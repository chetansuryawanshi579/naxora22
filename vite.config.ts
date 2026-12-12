import { defineConfig, loadEnv } from "vite"
import { handleChatRequest, handleUsageRequest } from "./server/handlers"

function localApiPlugin(env: Record<string, string>) {
  return {
    name: "nexora-local-api",
    configureServer(server: any) {
      server.middlewares.use((req: any, res: any, next: () => void) => {
        const pathname = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost:5173"}`).pathname
        const handler = pathname === "/api/chat"
          ? handleChatRequest
          : pathname === "/api/usage"
            ? handleUsageRequest
            : null
        if (!handler) return next()

        void (async () => {
          const headers = new Headers()
          for (const name of ["authorization", "content-type", "origin"]) {
            const value = req.headers[name]
            if (typeof value === "string") headers.set(name, value)
          }

          let body: Uint8Array | undefined
          if (req.method !== "GET" && req.method !== "HEAD") {
            const chunks: Uint8Array[] = []
            let length = 0
            for await (const chunk of req as AsyncIterable<Uint8Array | string>) {
              const bytes = typeof chunk === "string" ? new TextEncoder().encode(chunk) : new Uint8Array(chunk)
              chunks.push(bytes)
              length += bytes.length
            }
            body = new Uint8Array(length)
            let offset = 0
            for (const chunk of chunks) {
              body.set(chunk, offset)
              offset += chunk.length
            }
          }

          const request = new Request(new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost:5173"}`), {
            method: req.method,
            headers,
            body: body?.byteLength ? body : undefined,
          })
          const response = await handler(request, env)
          res.statusCode = response.status
          response.headers.forEach((value, name) => res.setHeader(name, value))
          res.end(await response.text())
        })().catch((error: unknown) => {
          console.error("Local Nexora API failed", error instanceof Error ? error.message : "unknown error")
          if (!res.headersSent) {
            res.statusCode = 500
            res.setHeader("Content-Type", "application/json")
          }
          res.end(JSON.stringify({ error: "The local Nexora API could not complete the request." }))
        })
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "")
  return {
    esbuild: { jsx: "automatic" },
    plugins: [localApiPlugin(env)],
  }
})
