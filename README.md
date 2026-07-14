# AI Research Agent — tool-calling agent with a live reasoning UI

An autonomous AI agent: give it a task, and it plans, calls **tools** (web
search + a persistent workspace), and reports back — with every step streamed
to the UI in real time so you can see *how* it reached the answer.

Built to demonstrate **agentic AI / LLM tool-use (function calling)** — the
complement to the retrieval (RAG) shown in the companion
[`support-assistant`](../support-assistant) project.

## What it shows

- **Function calling / agent loop** — the model decides which tools to call,
  with what arguments, over multiple steps, until it can answer.
- **Real tools, real side effects** — Wikipedia search (no API key) and a
  Supabase-backed workspace the agent reads from and writes to.
- **Streaming step timeline** — tool calls, observations, and the final answer
  stream to the browser as NDJSON.
- **Sane boundaries** — step cap, server-only DB access (service-role key never
  reaches the browser), per-session data scoping, no login friction.

## Stack

| Concern   | Choice                                                  |
| --------- | ------------------------------------------------------ |
| Framework | Next.js 16 (App Router) + TypeScript + Tailwind v4     |
| LLM       | Google **Gemini** (`@google/genai`, free) — swappable  |
| Tools     | Wikipedia REST (keyless) + **Supabase** workspace      |
| Deploy    | Vercel + Supabase, all free tiers                      |

## How it works

```
User task ─▶ /api/agent (streams NDJSON)
               │
               ▼
   ┌── agent loop (max 8 steps) ──────────────────────┐
   │  Gemini → functionCalls?                          │
   │    yes → run tool(s) → feed results back ─┐       │
   │    no  → final answer ────────────────────┼─▶ done│
   └───────────────────────────────────────────┘       │
        tools: web_search · save_item · list_items      │
        (each step is streamed to the UI as it happens) │
```

Data is scoped by an `agent_session` cookie — every visitor gets an isolated
workspace, no sign-up required. The browser never touches Supabase directly;
all tool execution happens on the server.

## Setup

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com) (free).
2. **SQL Editor** → paste `supabase/migrations/0001_init.sql` → **Run**.
3. **Project Settings → API**: copy the Project URL and the `service_role` key.

### 2. Gemini

Get a free key at [aistudio.google.com](https://aistudio.google.com) (no card).

### 3. Env + run

```bash
cp .env.local.example .env.local   # fill in GEMINI_API_KEY, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
npm install
npm run dev
```

Open http://localhost:3000 and try one of the example tasks.

## Deploy

Push to a public GitHub repo → import into [Vercel](https://vercel.com) → add
the same three env vars. Done.

## Project layout

```
src/
  app/
    page.tsx              renders the agent UI
    api/agent/route.ts    streaming agent endpoint (NDJSON)
  components/Agent.tsx    live step timeline UI
  lib/
    agent.ts              the agent loop (provider-agnostic)
    tools.ts              tool schemas + executors
    supabase.ts           service-role client (server-only)
supabase/
  migrations/0001_init.sql   items table + RLS (deny-all to anon)
```

## Swapping the LLM

`src/lib/agent.ts` holds the only LLM-specific code. To use Claude
(`claude-opus-4-8`) or OpenAI, swap the client and tool-call plumbing there —
the tools and UI are unchanged.
