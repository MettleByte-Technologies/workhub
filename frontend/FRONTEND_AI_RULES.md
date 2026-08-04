# Frontend AI Coding Rules

Stack: React + TypeScript + Zod + shadcn/ui

## 1. Naming Conventions

**Files & Folders** — kebab-case, suffix by role:
- `task-list.tsx`, `task-card.tsx`, `use-tasks.ts`, `task.schema.ts`, `task.api.ts`
- shadcn-generated components stay as-is under `components/ui/` — don't rename.

**TypeScript** — camelCase for variables/functions, PascalCase for components/types:
- Components: `TaskList`, `TaskCard` (PascalCase, one component per file, file name matches export)
- Hooks: `useTasks`, `useCreateTask` (camelCase, always prefixed `use`)
- Types: `Task`, `CreateTaskRequest` (inferred from Zod, same as backend)
- Enums/constants: `UPPER_SNAKE_CASE`

**Routes/pages** (if using file-based routing) — kebab-case folder/file names matching URL segments.

## 2. Folder Structure (feature-based)

```
src/
  features/
    task/
      components/
        task-list.tsx
        task-card.tsx
        task-form.tsx
      hooks/
        use-tasks.ts          # React Query hook wrapping task.api.ts
        use-create-task.ts
      task.api.ts               # fetch calls for this feature only
      task.schema.ts            # Zod schemas + inferred types (mirrors backend contracts)
  components/
    ui/                          # shadcn primitives, untouched
    shared/                      # app-wide reusable components (not feature-specific)
  lib/
    api-client.ts                # base fetch wrapper (auth headers, base URL, envelope parsing)
    query-client.ts              # React Query client config
  hooks/                         # app-wide hooks (e.g. use-auth)
  routes/ or pages/
  types/                         # only truly global types, not feature-specific
```

## 3. SOLID / Component Rules

- **Single Responsibility**: one component = one concern. Split "smart" (data-fetching) from "dumb" (presentational) components — presentational components take props only, no hooks that fetch data.
- **Composition over prop-drilling**: use children/slots (shadcn pattern) instead of deeply nested prop chains.
- Keep components small — extract a sub-component once a file mixes more than one visual concern.
- No business logic inside JSX/render — compute in a hook or helper function above the return.

## 4. Zod & Types

- Schemas for API requests/responses **mirror the backend contracts exactly** (same field names/types) — copied manually per the "option 3, no shared package for now" decision. Keep `task.schema.ts` in frontend structurally identical to backend's.
- Every API response is parsed through the response Zod schema before use — never trust `response.json()` directly, so the frontend never silently accepts a shape mismatch.
- Forms use `react-hook-form` + `@hookform/resolvers/zod`, reusing the same request schema as the API call — one schema drives both validation and submit payload.

## 5. API Layer Rules

- All HTTP calls go through `lib/api-client.ts` — a single wrapper that:
  - attaches auth token
  - unwraps the standard `{ success, data }` / `{ success, error }` envelope
  - throws a typed `ApiError` on `success: false`
- Feature `*.api.ts` files only call `apiClient`, never `fetch` directly.
- No manual `try/catch` per component. Data fetching goes through **React Query** (`useQuery`/`useMutation`); errors surface via `error` state from the hook, not local try/catch.
- Mutations that change server state must invalidate the relevant query key on success — no manual refetch calls scattered in components.

## 6. State Management

- **Server state** → React Query only (cache, loading, error, refetch).
- **Client-only UI state** (modals, form step, filters) → local `useState` or a small feature-scoped store — never put server data in global state.
- Avoid global state libraries unless a genuine cross-feature client state need arises.

## 7. Error & Loading UI

- Every data-fetching component handles three states explicitly: loading, error, success — no silent blank screens.
- Use shared `<ErrorState />` / `<LoadingState />` components (shadcn-styled) instead of ad-hoc spinners/text per feature.
- API error messages shown to the user come from `ApiError.message` (backend's `error.message`), not generic hardcoded text, unless it's a network-level failure.

## 8. General

- No inline styles — Tailwind utility classes only (shadcn convention).
- No `any` — infer types from Zod schemas everywhere.
- Keep hooks pure and reusable — a hook should work regardless of which component calls it.
- Co-locate feature code; only promote to `shared/` or `lib/` once reused by 2+ features.
