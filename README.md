# Nexora AI

A React, Vite, and TypeScript AI workspace with a Vercel Function proxy for Gemini. The browser calls the same-site `/api/chat` endpoint, so it does not make a cross-origin request to n8n or expose the Gemini key.

## Local preview

1. Copy `.env.example` to `.env.local`.
2. Add a newly rotated Google AI Studio key as `GEMINI_API_KEY`. Keep this server-only name; do not rename it to `VITE_GEMINI_API_KEY`.
3. Add the Supabase project URL and anon key as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Apply the SQL migrations in `supabase/migrations/` in filename order in the Supabase SQL Editor. For a project where the original usage migration is already applied, apply `20261211230000_nexora_free_message_limit.sql`.
5. In Supabase Auth settings, enable anonymous sign-ins and add `http://localhost:5173/**` and your deployed Nexora URL to the allowed redirect URLs.
6. Run `npm install` and `npm run dev`, then open `http://localhost:5173`.

Vite serves the same `/api/chat` and `/api/usage` handlers locally. On Vercel, files in `/api` are deployed as serverless functions.

## Vercel setup

The server accepts `GEMINI_API_KEY` or the existing Vercel `GOOGLE_GENERATIVE_AI_API_KEY` variable. Rotate the key that was pasted into chat and replace the Vercel value with the new key as a **server-side Secret**. Do not use a `VITE_` prefix. Keep the Supabase URL and anon key as the public `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` variables. Redeploy after changing environment variables.

The Gemini API key previously pasted into chat should be revoked and replaced before enabling AI requests. The app uses the `gemini-flash-latest` `generateContent` endpoint supplied for this project.

## Free usage

- Guests get 50 preview messages. Supabase anonymous auth and the usage table keep this count across normal page reloads.
- Creating a free account keeps access free indefinitely and allows 100 messages per UTC day.
- The daily counter is enforced by a Supabase function using the signed-in user ID. A guest who clears browser storage can start a new anonymous session; enable Supabase CAPTCHA or add stronger anonymous-abuse controls before a public launch.
- AI requests are counted when sent, including requests that Gemini rejects or cannot complete.
- Conversation text remains in this browser's local storage. The usage table stores only counters, not message content.

## Attachments

The workspace accepts up to five PDF, TXT, CSV, JSON, PNG, JPG, or WebP files, with a combined limit of 2.4 MB per request to stay within the Vercel Function request-body limit.
