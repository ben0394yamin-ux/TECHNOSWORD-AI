# TECHNOSWORD AI

Persian-first responsive creative studio. The GitHub Pages frontend remains static; the optional API backend is in `backend/`.

## Frontend
- GitHub Pages URL: https://ben0394yamin-ux.github.io/TECHNOSWORD-AI/
- The browser-local lightweight text model remains available.
- Account and real image-generation controls call the backend only when `config.js` contains the deployed Worker URL.

## Backend (free-tier starter)
See [backend/README.md](backend/README.md). It includes D1 schema, a Cloudflare Worker, username/password accounts, server-side daily generation quota, chat-history API routes, and FLUX.1 Schnell image generation.

The backend is **not deployed yet**. It requires a free Cloudflare account, a D1 database, deploying `backend/worker.js`, and setting `window.TECHNOSWORD_API_URL` in `config.js`. No secret token belongs in frontend code.

## Honest capability status
- Working in the frontend: responsive UI, language selector, local browser text model (device-dependent), Aparat search/embed interface.
- Backend code prepared but not live: account signup/login, quota enforcement, conversation/message storage, real AI image generation.
- Not yet connected: AI video generation, AI music generation, external account integrations (Google, Apple, ChatGPT, PlayStation, Xbox, Steam, Spotify, Aparat publishing).
- Free service limits apply. Cloudflare Workers AI has a shared daily free allocation; it cannot guarantee 100 images for every user. D1 storage is finite and is not unlimited.

Never commit API keys, passwords, or private credentials. Do not collect unnecessary personal information, especially from children.
