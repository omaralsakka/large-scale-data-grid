# Coding rules · Large-Scale Data Grid

These rules apply to every AI session (Claude, Cursor, Codex, …) and every contributor. They are the same rules as the portfolio monorepo this project comes from, adapted to a repository that has a backend.

## Layout

pnpm workspaces. Services run TypeScript directly on Node 24 (type stripping), so there is no build step for them: only erasable syntax (no `enum`, no parameter properties, no namespaces), and relative imports keep their `.ts` extension. The web app is built by Vite.

```
apps/
  web/          # Vite + React + AG Grid: toolbar and the centred customer grid
  grid-api/     # Fastify: sessions, HTTP chunks, WebSocket tunnel, SSE change feed, /admin/faults
  write-api/    # Fastify: customer writes through the outbox, /admin/live
  projector/    # outbox → projection, change log, revision → Redis pub/sub
packages/
  contracts/    # domain types, zod schemas (HTTP, tunnel frames, changes), cursor codec, event names
  query/        # keyset chunk query, Redis chunk cache with PostgreSQL fallback, sessions
  db/           # SQL migrations, deterministic seed, Kysely types, setup CLI
  testkit/      # Testcontainers helpers
infra/          # docker-compose.yml, nginx.conf, Dockerfile
```

- Apps never import from each other. Shared code goes in a package, imported by name (`import { encodeCursor } from "contracts"`), never by relative path into another workspace.
- The web app imports only `contracts` (types and constants). It talks to the backend over HTTP, SSE and WebSocket.
- Event and frame names match the Large-Scale Data Grid simulator (`contracts/src/events.ts`). Do not rename them.

## Code style

- No `function` declarations: `export const readChunk = async (input: ChunkInput) => { … }`.
- Named exports only (default exports only in config files).
- Names are at least 3 characters (`id`, `db`, `sql`, `cn` are allowed). `index`, not `i`; `event`, not `e`.
- Types live in the folder's `types.ts`, never inline in component, hook or service files. Helpers go in `utils/`, one concern per file.
- `import type` for types. No `any`, no untyped values (`recommended-type-checked`).
- Return types are inferred unless inference is wrong.
- Comments only for constraints the code cannot show.

## Web app

- React 19 + TypeScript 6 (strict) + Vite 8, Tailwind CSS v4 (CSS-first `@theme`, no `tailwind.config`), Zustand, `lucide-react`, AG Grid Community.
- Every component is an arrow function constant with a named export and typed props. One component per file; file name = component name. One hook per file in `hooks/`.
- Folder shape, for the page and every parent component folder:

```
<folder>/
  <FolderComponent>.tsx
  types.ts
  hooks/  utils/  components/
  __tests__/{unit,integration,mocks}/
```

- Colours, fonts and type roles come from `apps/web/src/styles/globals.css` (the simulator's dark green grid theme). Use token classes (`bg-grid-bg`, `text-fg-muted`, `border-line`); no raw hex values in components. Text uses `text-<role>` classes (`text-label`, `text-caption`, …): lint rejects raw size, weight, leading and tracking classes.

## Tests

- Vitest. Unit tests in `src/**/__tests__/unit/`, integration tests in `src/**/__tests__/integration/` (backend: real PostgreSQL and Redis through Testcontainers). Shared fixtures go in the nearest `__tests__/mocks/`, built with factories that take overrides.
- One test per behaviour; no `it.each` over variants; no tests of copy or styling classes. Assert outcomes: HTTP status, rows, frames, events, what the visitor sees.

## Safety

- Every customer is generated. No real data, no secrets: `.env.example` only.
- `/admin/*` endpoints exist only when `ENABLE_FAULTS=true` (the Compose demo sets it).

## Workflow

- `pnpm verify` before every commit (format check, lint, typecheck, tests), plus `pnpm build`.
- One commit per phase on `main`. The GitHub repository stays **private** until Omar approves making it public.
