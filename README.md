# Conversa backend

The backend provides account authentication, per-account WhatsApp sessions,
chat and instruction APIs, public reviews, and authenticated Socket.IO events.

## Configuration

Copy `.env.example` to `.env` for local development and configure:

- `MONGODB_URI` — MongoDB connection used for accounts, account data, and
  WhatsApp RemoteAuth session archives in GridFS.
- `JWT_SECRET` — a secret containing at least 32 bytes.
- `FRONTEND_CLOUD_URL` and `FRONTEND_LOCAL_URL` — allowed frontend origins;
  comma-separated origins are supported.
- `REDIS_URL` — optional for local single-instance development, required in
  production for Socket.IO fanout, active-user presence, and WhatsApp worker
  ownership/RPC.
- `WHATSAPP_MAX_SESSIONS` — maximum number of WhatsApp browser sessions across
  all instances (default 10).
- `WHATSAPP_MAX_SESSIONS_PER_INSTANCE` — browser-session limit per Node.js
  process (default 2).
- `GROQ_API_KEY` — required for AI-generated replies.

Each WhatsApp account runs one browser session. At the default per-process
limit, supporting ten connected accounts requires at least five backend
processes with sufficient memory for two Chromium processes each. Redis and
MongoDB must be reachable by every process. The `WHATSAPP_MAX_SESSIONS` limit
does not provision processes or memory automatically.

## Authentication and data

Create accounts with `POST /api/v1/auth/register`, sign in with
`POST /api/v1/auth/login`, and send the returned bearer token with protected
API requests and Socket.IO connections. WhatsApp pairing is separate from
account login; the frontend uses `/whatsapp/connect`.

Chat state and instruction records are scoped to their owning account. Existing
instruction documents without an owner and the old local JSON chat-mode state
are not automatically assigned to a new account. Review and explicitly map any
legacy data before migrating it; do not assign it to an arbitrary account.

## Running

```sh
npm install
npm test
npm run dev
```
