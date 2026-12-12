import { createClient } from "@supabase/supabase-js"
import type { Session } from "@supabase/supabase-js"

const projectUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

export const isSupabaseConfigured = Boolean(projectUrl && anonKey)

export const supabase = isSupabaseConfigured
  ? createClient(projectUrl!, anonKey!, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null

let anonymousSessionRequest: Promise<Session> | null = null

export async function ensureWorkspaceSession(): Promise<Session> {
  if (!supabase) throw new Error("Add the Supabase URL and anon key to connect your preview session.")
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  if (data.session) return data.session

  if (!anonymousSessionRequest) {
    anonymousSessionRequest = (async () => {
      const result = await supabase.auth.signInAnonymously({ options: { data: { source: "nexora-preview" } } })
      if (result.error) throw result.error
      if (!result.data.session) throw new Error("Enable anonymous sign-ins in Supabase Auth to start the free preview.")
      return result.data.session
    })().finally(() => { anonymousSessionRequest = null })
  }
  return anonymousSessionRequest
}
