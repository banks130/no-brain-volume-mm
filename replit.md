# Volume Bot Dashboard

A full-stack control panel for managing a Solana volume generation bot on devnet.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/volume-bot run dev` — run the frontend dashboard
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 + WebSocket (`ws` library)
- Frontend: React + Vite + TailwindCSS + shadcn/ui
- Validation: Zod (`zod/v4`), Orval codegen from OpenAPI
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — API contract (source of truth)
- `lib/api-client-react/src/generated/` — generated React Query hooks
- `lib/api-zod/src/generated/` — generated Zod schemas (used by server)
- `artifacts/api-server/src/lib/bot-service.ts` — bot simulation engine
- `artifacts/api-server/src/lib/ws-server.ts` — WebSocket server
- `artifacts/api-server/src/routes/bot.ts` — bot REST API routes
- `artifacts/volume-bot/src/pages/dashboard.tsx` — main dashboard UI
- `artifacts/volume-bot/src/hooks/use-volume-bot-ws.ts` — WebSocket hook

## Architecture decisions

- Bot logic is isolated in `bot-service.ts` with a pub/sub listener pattern — routes and WS server both subscribe to the same event stream.
- WebSocket server shares the same HTTP server instance as Express (no extra port needed).
- The `/ws` path is registered in `artifact.toml` so the shared proxy forwards WebSocket upgrades correctly.
- Bot simulates realistic Solana devnet trading activity — no real RPC calls required for the dashboard to work.
- Volume stats accumulate per-phase and reset every 30 seconds to simulate trading cycles.

## Product

Users can select a package tier (micro/pump/trending/moon), start the bot, and watch real-time logs and volume stats stream in via WebSocket. Status indicators show running/stopped state and the current network (DEVNET/MAINNET-BETA).

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Always run `pnpm --filter @workspace/api-spec run codegen` after changing `lib/api-spec/openapi.yaml`
- Google Fonts `@import url(...)` must be the very first line of `index.css` — before any other imports
- `BotStartInputPackage` is a runtime enum object (not just a type) — don't import it with `import type`
- `/ws` must be listed in `artifact.toml` paths alongside `/api` for WebSocket proxying to work

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
