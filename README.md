# NEXORA AI — frontend preview

A responsive React, Vite, TypeScript, and Tailwind frontend for an AI productivity workspace. Start it with `npm install` and `npm run dev`.

## Frontend-only scope

- The landing page, dashboard navigation, task modes, local file selection, pricing preview, and account forms are frontend UI.
- Assistant replies only appear after a configured n8n webhook returns one. Without it, the workspace explains setup and keeps the draft unsent.
- Login and signup validate form fields but do not create accounts or save passwords. Supabase is not connected.
- Conversation history is saved in this browser only after a real assistant reply. It is not synced or private to a user account.
- Plan selection is a preview. There is no payment or subscription flow.
- The pasted Asteroid Belt Planet source ends mid-animation-loop, so it is not a valid component. The landing page uses a CSS planetary illustration until the complete source is available.

## Optional AI connection

Copy `.env.example` to `.env.local` and set `VITE_N8N_WEBHOOK_URL` to the frontend-accessible webhook URL. Restart Vite after editing environment variables. The endpoint should accept a JSON body with `conversationId`, `message`, `selectedLanguage`, `taskType`, `history`, and `attachments`, and return a non-empty `reply`.

File attachments are limited to five files, up to 10 MB each. Supported types are PDF, TXT, CSV, JSON, PNG, JPG, and WebP. A configured webhook receives each selected file as base64 in the request body.
