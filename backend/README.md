# TECHNOSWORD AI backend (free-tier starter)

This backend is designed for the existing GitHub Pages frontend. It adds username/password accounts, server-side daily generation quota, chat-history storage, and real image generation.

## Important limits
- Cloudflare Workers Free currently includes 100,000 Worker requests/day; Workers AI includes 10,000 Neurons/day. These are shared account limits, not 100 image generations per person guaranteed. Usage stops when the free provider allocation is exhausted. No paid upgrade is required or assumed.
- The image route uses Cloudflare-hosted `@cf/black-forest-labs/flux-1-schnell`.
- This does **not** provide AI video or AI music generation. There is no confirmed zero-cost unlimited video/music API in this project. Do not present storyboards, GIFs, slideshows, or synthesized tones as AI video/music generation.
- The account is username/password based and does not include email verification or password recovery. Users must use a unique strong password. Do not collect children's real names, addresses, phone numbers, or other unnecessary personal information.
- The current starter stores chat history and supports up to 100 conversations in the list response; storage is subject to D1 free-tier limits, so it is not literally unlimited.

## Deploy
1. Create a free Cloudflare account (no paid plan).
2. Install Wrangler on a computer: `npm install -g wrangler`, then `wrangler login`.
3. From this folder, create a D1 database: `wrangler d1 create technosword-ai`.
4. Copy the returned database ID into `wrangler.toml`.
5. Apply schema: `wrangler d1 execute technosword-ai --file=./schema.sql`.
6. Deploy: `wrangler deploy`.
7. Set the deployed Worker URL as `window.TECHNOSWORD_API_URL` in the frontend's `config.js`.
8. Test `/health`, then create a test account and verify signup, login, quota, and image generation.

Never put a Cloudflare API token in the frontend or Git repository. The Worker uses a Cloudflare AI binding, not a browser-visible API key.

## Routes
- `POST /api/signup` — username + password (12+ characters)
- `POST /api/login`, `POST /api/logout`, `GET /api/me`
- `POST /api/image` — real FLUX image generation; consumes one daily unit
- `GET/POST /api/conversations`, `PUT /api/conversations/:id/title`
- `GET/POST /api/conversations/:id/messages`

Before public launch, add automated abuse/rate-limit protection, password reset/recovery, moderation, retention controls, and a tested account deletion flow.
