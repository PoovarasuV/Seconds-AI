# SECONDS — Founder Setup

## 1. Required environment

Copy `.env.example` to `.env`. Configure a new Google Gemini API key and two separate random OpenHands secrets. Never expose these values in frontend variables, localStorage, screenshots, source control or customer responses.

```bash
cp .env.example .env
openssl rand -hex 32
openssl rand -hex 32
```

Use the first generated value as `OPENHANDS_API_KEY`, the second as `OPENHANDS_SECRET_KEY`.

## 2. Start the local development stack

Terminal 1 — install dependencies once:

```bash
npm install
./scripts/setup-openhands.sh
```

Terminal 2 — OpenHands Agent Server:

```bash
npm run openhands:server
```

Terminal 3 — SECONDS frontend and API:

```bash
npm run dev
```

Open http://localhost:5180.

Ports:
- Vite frontend: 5180
- Express backend: 8788
- OpenHands Agent Server: 8000

## 3. Gemini

Create a key in Google AI Studio and add it to `.env`:

```dotenv
GEMINI_API_KEY=your_key
GEMINI_MODEL=gemini-2.5-flash
```

The OpenHands bridge derives the LiteLLM model identifier from the same `GEMINI_MODEL` setting used by documentation generation. Configure the model only once. Do not assume free-tier quotas are unlimited.

If a key has previously been pasted into a chat, revoke it and issue a replacement.

## 4. Supabase (deferred)

The SQL migration under `supabase/migrations/` is a starting schema and RLS baseline. Authentication, cloud project persistence and storage are not connected in this build. Projects are saved in browser localStorage.

Before enabling Supabase, test ownership and RLS with at least two separate accounts. Keep the service-role key on the server only.

## 5. Razorpay (deferred)

No Razorpay checkout, webhook or payment verification is active. Do not grant paid credits based on browser-side state. Implement server-created orders, signature verification, webhook verification and idempotent ledger updates before accepting payments.

## 6. Quality and preview

The Project Quality Inspector uses deterministic static heuristics. Its score is not a security certification or proof of production readiness.

The Preview tab currently displays a source-oriented placeholder. OpenHands can run terminal commands as part of agent tasks, but this version does not expose an interactive terminal or a managed executable preview server.

## 7. Public launch blockers

Before opening SECONDS to customers, implement:
- Authentication and owner-scoped project storage.
- Disposable isolated execution containers per project/task.
- Resource and network restrictions for generated code.
- A real preview/deployment runtime on a separate origin.
- Persistent agent conversations and progress streaming.
- Rate limits, credit ledger and idempotent usage accounting.
- Monitoring, audit logs, backups and incident response.
- Security review and abuse controls.

Do not expose the local OpenHands Agent Server to the internet. Its tools can read/write files and execute commands in the server's workspace.
