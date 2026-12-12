type RuntimeEnvironment = Record<string, string | undefined>

type UsageSnapshot = {
  allowed: boolean
  tier: "preview" | "free"
  used: number
  limit: number
  remaining: number
  code?: "PREVIEW_LIMIT" | "DAILY_LIMIT"
}

type ChatMessage = { role: "user" | "assistant"; content: string }
type ChatAttachment = { name: string; type: string; size: number; data: string }

const maximumAttachmentBytes = 2_400_000
const allowedAttachmentTypes = new Set([
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/json",
  "image/png",
  "image/jpeg",
  "image/webp",
])

function runtimeEnvironment(): RuntimeEnvironment {
  const processLike = (globalThis as typeof globalThis & { process?: { env?: RuntimeEnvironment } }).process
  return processLike?.env ?? {}
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } })
}

function readSupabaseConfig(env: RuntimeEnvironment) {
  const url = (env.VITE_SUPABASE_URL ?? env.SUPABASE_URL ?? "").trim().replace(/\/$/, "")
  const anonKey = (env.VITE_SUPABASE_ANON_KEY ?? env.SUPABASE_ANON_KEY ?? "").trim()
  return url && anonKey ? { url, anonKey } : null
}

async function getAuthenticatedUser(request: Request, env: RuntimeEnvironment) {
  const config = readSupabaseConfig(env)
  const authorization = request.headers.get("authorization")
  const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!config || !accessToken) return null

  const response = await fetch(`${config.url}/auth/v1/user`, {
    headers: { apikey: config.anonKey, Authorization: `Bearer ${accessToken}` },
  })
  if (!response.ok) return null
  const user = await response.json() as { id?: string; is_anonymous?: boolean }
  return user.id ? { ...config, accessToken, user } : null
}

function usageFromRpc(value: unknown): UsageSnapshot | null {
  const row = Array.isArray(value) ? value[0] : value
  if (!row || typeof row !== "object") return null
  const candidate = row as Partial<UsageSnapshot>
  if (
    typeof candidate.allowed !== "boolean" ||
    (candidate.tier !== "preview" && candidate.tier !== "free") ||
    typeof candidate.used !== "number" ||
    typeof candidate.limit !== "number" ||
    typeof candidate.remaining !== "number"
  ) return null
  return candidate as UsageSnapshot
}

async function callUsageRpc(
  session: NonNullable<Awaited<ReturnType<typeof getAuthenticatedUser>>>,
  functionName: "consume_nexora_message" | "get_nexora_usage",
) {
  const response = await fetch(`${session.url}/rest/v1/rpc/${functionName}`, {
    method: "POST",
    headers: {
      apikey: session.anonKey,
      Authorization: `Bearer ${session.accessToken}`,
      "Content-Type": "application/json",
    },
    body: "{}",
  })
  if (!response.ok) throw new Error(`Supabase usage RPC failed (${response.status})`)
  return response.json() as Promise<unknown>
}

function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin")
  return !origin || origin === new URL(request.url).origin
}

function parseHistory(value: unknown): ChatMessage[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is ChatMessage => Boolean(
      item && typeof item === "object" &&
      ((item as ChatMessage).role === "user" || (item as ChatMessage).role === "assistant") &&
      typeof (item as ChatMessage).content === "string",
    ))
    .slice(-12)
    .map(item => ({ role: item.role, content: item.content.slice(0, 4_000) }))
}

function parseAttachments(value: unknown): ChatAttachment[] | null {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > 5) return null
  let totalBytes = 0
  const files: ChatAttachment[] = []
  for (const item of value) {
    if (!item || typeof item !== "object") return null
    const file = item as Partial<ChatAttachment>
    if (
      typeof file.name !== "string" || file.name.length > 160 ||
      typeof file.type !== "string" || !allowedAttachmentTypes.has(file.type) ||
      typeof file.size !== "number" || file.size < 0 ||
      typeof file.data !== "string" || file.data.length > 3_300_000
    ) return null
    totalBytes += file.size
    if (totalBytes > maximumAttachmentBytes) return null
    files.push({ name: file.name, type: file.type, size: file.size, data: file.data })
  }
  return files
}

function taskInstruction(taskType: unknown, selectedLanguage: unknown, sourceLanguage: unknown, targetLanguage: unknown) {
  const task = typeof taskType === "string" ? taskType : "chat"
  const responseLanguage = typeof selectedLanguage === "string" ? selectedLanguage : "English"
  const taskGuide: Record<string, string> = {
    translate: `Translate accurately from ${String(sourceLanguage ?? "Auto-detect")} to ${String(targetLanguage ?? "English")}, preserving meaning and tone.`,
    documents: "Help the user understand and summarize attached documents. Ground answers in the provided files.",
    guide: "Turn the user's goal into clear, practical steps.",
    research: "Give a careful, structured overview and distinguish established facts from uncertainty.",
    create: "Help draft and improve the requested creative or work material.",
    data: "Analyze the provided data carefully and explain conclusions in plain language.",
  }
  return `You are Nexora AI, a clear and thoughtful assistant. Reply in ${responseLanguage}. ${taskGuide[task] ?? "Answer the user's question directly and helpfully."}`
}

export async function handleUsageRequest(request: Request, env = runtimeEnvironment()): Promise<Response> {
  if (request.method !== "GET") return json({ error: "Use GET for this endpoint." }, 405)
  if (!isSameOrigin(request)) return json({ error: "This request must come from the Nexora site." }, 403)

  const session = await getAuthenticatedUser(request, env)
  if (!session) return json({ error: "Your preview session is not ready. Refresh the page and try again." }, 401)
  try {
    const result = await callUsageRpc(session, "get_nexora_usage")
    const usage = usageFromRpc(result)
    if (!usage) throw new Error("Unexpected usage response")
    return json({ usage })
  } catch (error) {
    console.error("Nexora usage lookup failed", error instanceof Error ? error.message : "unknown error")
    return json({ error: "Usage tracking is not ready. Apply the Nexora usage migration in Supabase." }, 503)
  }
}

export async function handleChatRequest(request: Request, env = runtimeEnvironment()): Promise<Response> {
  if (request.method !== "POST") return json({ error: "Use POST for this endpoint." }, 405)
  if (!isSameOrigin(request)) return json({ error: "This request must come from the Nexora site." }, 403)
  const apiKey = env.GEMINI_API_KEY?.trim() || env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()
  if (!apiKey) return json({ error: "Gemini is not configured on the server. Add GEMINI_API_KEY or GOOGLE_GENERATIVE_AI_API_KEY in the server environment, then redeploy." }, 503)
  if (!readSupabaseConfig(env)) return json({ error: "Account usage is not configured. Add the Supabase URL and anon key." }, 503)

  const session = await getAuthenticatedUser(request, env)
  if (!session) return json({ error: "Your preview session is not ready. Refresh the page and try again." }, 401)

  let input: Record<string, unknown>
  try {
    const value = await request.json() as unknown
    if (!value || typeof value !== "object" || Array.isArray(value)) return json({ error: "The message request is invalid." }, 400)
    input = value as Record<string, unknown>
  } catch {
    return json({ error: "The message request is not valid JSON." }, 400)
  }

  const message = typeof input.message === "string" ? input.message.trim() : ""
  const attachments = parseAttachments(input.attachments)
  if ((!message && !attachments?.length) || message.length > 8_000 || !attachments) {
    return json({ error: "Add a message and keep attached files under 2.4 MB total." }, 400)
  }

  let usage: UsageSnapshot | null = null
  try {
    usage = usageFromRpc(await callUsageRpc(session, "consume_nexora_message"))
    if (!usage) throw new Error("Unexpected usage response")
  } catch (error) {
    console.error("Nexora usage reservation failed", error instanceof Error ? error.message : "unknown error")
    return json({ error: "Usage tracking is not ready. Apply the Nexora usage migration in Supabase." }, 503)
  }
  if (!usage.allowed) {
    const isPreview = usage.code === "PREVIEW_LIMIT" || usage.tier === "preview"
    return json({
      code: isPreview ? "PREVIEW_LIMIT" : "DAILY_LIMIT",
      error: isPreview
        ? "You’ve used all 50 preview messages. Create a free account to keep going."
        : "You’ve used today’s 10 free messages. Your free plan refreshes tomorrow.",
      usage,
    }, 429)
  }

  const history = parseHistory(input.history).map(item => ({
    role: item.role === "assistant" ? "model" : "user",
    parts: [{ text: item.content }],
  }))
  const userParts: Array<Record<string, unknown>> = []
  if (message) userParts.push({ text: message })
  for (const file of attachments) {
    userParts.push({ text: `Attached file: ${file.name}` })
    userParts.push({ inlineData: { mimeType: file.type, data: file.data } })
  }
  const contents = [...history, { role: "user", parts: userParts }]
  const payload = {
    systemInstruction: {
      parts: [{ text: taskInstruction(input.taskType, input.selectedLanguage, input.sourceLanguage, input.targetLanguage) }],
    },
    contents,
    generationConfig: { temperature: 0.65, maxOutputTokens: 1_200 },
  }

  try {
    const requestGemini = () => fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(payload),
    })
    let response = await requestGemini()
    for (let retry = 0; response.status === 503 && retry < 2; retry += 1) {
      await new Promise(resolve => setTimeout(resolve, 300 * (2 ** retry)))
      response = await requestGemini()
    }

    if (!response.ok) {
      const status = response.status
      console.error("Gemini request failed", { status })
      return json({
        error: status === 401 || status === 403
          ? "Gemini rejected the server API key. Replace the Gemini server secret in the environment."
          : status === 429
            ? "Gemini is temporarily rate-limited. Please try again shortly."
            : status === 503
              ? "Gemini is temporarily unavailable. Please wait a moment and try again."
              : status >= 500
                ? "Gemini encountered a temporary server error. Please try again shortly."
                : "Gemini could not process that message. Try shortening it or using a smaller attachment.",
        usage,
      }, status === 503 ? 503 : 502)
    }
    const result = await response.json() as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
    }
    const reply = result.candidates?.[0]?.content?.parts?.map(part => part.text ?? "").join("").trim()
    if (!reply) {
      return json({ error: "Gemini returned an empty answer. Please rephrase and try again.", usage }, 502)
    }
    return json({ reply, usage })
  } catch (error) {
    console.error("Gemini request could not be completed", error instanceof Error ? error.message : "unknown error")
    return json({ error: "Nexora could not reach Gemini. Check the server connection and try again.", usage }, 502)
  }
}
