# Backend AI Coding Rules

Stack: Node + Express + TypeScript + Zod + Postgres (stored procedures only, no ORM)

## 1. Naming Conventions

**Files & Folders** — kebab-case, suffix by role:
- `task.controller.ts`, `task.service.ts`, `task.repository.ts`, `task.schema.ts`, `task.routes.ts`
- Folders: `src/modules/task/`, `src/modules/project/` (feature-based, not layer-based at root)

**Database** — snake_case:
- Tables: singular (`task`, `employee`, not `tasks`)
- Columns: `created_at`, `is_deleted`
- Stored procedures/functions: `sp_<verb>_<entity>` e.g. `sp_create_task`, `sp_get_leave_balance`

**TypeScript** — camelCase for variables/functions, PascalCase for types/classes/interfaces:
- Variables/functions: `createTask`, `taskId`
- Types/interfaces: `Task`, `CreateTaskRequest`, `TaskResponse`
- Classes: `TaskService`, `TaskRepository`
- Enums: PascalCase name, UPPER_SNAKE members — `enum TaskStatus { TODO = 'todo' }`
- Constants: `UPPER_SNAKE_CASE` (`MAX_FILE_SIZE`)

**Zod schemas** — suffix `Schema`, inferred types drop the suffix:
```ts
const taskSchema = z.object({...});
type Task = z.infer<typeof taskSchema>;
```

**Routes** — plural, kebab-case, REST verbs:
- `POST /api/tasks`, `GET /api/tasks/:id`, `PATCH /api/tasks/:id`, `DELETE /api/tasks/:id`

## 2. Folder Structure (feature-based)

```
src/
  modules/
    task/
      task.controller.ts    # HTTP layer only — parse req, call service, send res
      task.service.ts       # business logic, orchestration
      task.repository.ts    # calls stored procedures only, no business logic
      task.schema.ts         # Zod schemas + inferred types
      task.routes.ts         # route definitions, middleware wiring
      task.mapper.ts          # DB row -> response DTO mapping
  shared/
    middleware/              # auth, error-handler, validate-request
    utils/
    db/
      pool.ts                 # pg Pool instance
      call-procedure.ts       # generic SP caller helper
  config/
  app.ts
  server.ts
```

## 3. SOLID / OOP Rules

- **Single Responsibility**: controller only handles req/res; service only business logic; repository only DB calls. Never mix.
- **Dependency Inversion**: services depend on repository **interfaces**, not concrete classes — enables mocking in tests.
- **Open/Closed**: extend behavior via new classes/strategies, not by editing existing tested logic.
- Prefer **composition over inheritance** — no deep class hierarchies.
- One class = one file. One export per file where practical.

## 4. Zod & Type Rules

- One `<entity>.schema.ts` per module. Base schema mirrors camelCase API shape (not raw DB row).
- Explicit schemas per use case — do NOT chain `.pick()/.omit()` across many derived schemas. Define `createXRequestSchema`, `updateXRequestSchema`, `xResponseSchema` explicitly.
- Never return a raw DB row from controller. Always map DB row → response DTO via a `mapper.ts`, validated against `xResponseSchema` before sending.
- Validate all incoming request bodies/params/query with Zod via a shared `validateRequest` middleware — controllers never manually check fields.
- No `any`. Use `unknown` + Zod parse if type is uncertain.

## 5. Database Access Rules

- **No raw ad-hoc SQL in repository files.** All DB access goes through stored procedures via a single `callProcedure` helper.
- Repository functions are named after the procedure they call: `createTask()` → calls `sp_create_task`.
- Every write procedure call passes `created_by` / `modified_by` explicitly from the authenticated user context — never trust client input for these.
- Soft delete only — never hard `DELETE`, always `is_deleted = true` via procedure.

## 6. Error Handling

- Centralized error-handling middleware — services/controllers throw typed errors (`NotFoundError`, `ValidationError`, `ForbiddenError`), never send responses directly on error.
- No silent catches. Every catch block either re-throws or logs with context.

## 7. General

- Keep functions short — one clear responsibility, extract helpers instead of nesting logic.
- No magic strings/numbers — use enums or constants.
- Comments explain **why**, not what — code should be self-explanatory via naming.
- Multi-tenancy: every query/procedure scoped by `company_id` (via authenticated user context) — never trust `company_id` from client body.

## 8. Standard Response Format

Every API response follows the same envelope — success and error both:

```ts
// Success
{
  success: true,
  data: T,
  message?: string
}

// Error
{
  success: false,
  error: {
    code: string,      // e.g. "NOT_FOUND", "VALIDATION_ERROR"
    message: string
  }
}
```

- Build via shared helpers, never hand-roll `res.json()` shape in controllers:
```ts
sendSuccess(res, data, message?);
sendError(res, statusCode, code, message);
```
- HTTP status codes stay consistent per error type (400 validation, 401 auth, 403 forbidden, 404 not found, 500 unexpected).

## 9. No Manual try/catch Per Route

- Controllers/services never wrap logic in `try/catch` individually — one wrong catch can swallow errors or break flow inconsistently.
- Wrap every controller with a single `asyncHandler` utility that forwards thrown errors to Express's centralized error middleware:

```ts
// shared/utils/async-handler.ts
export const asyncHandler = (fn: RequestHandler): RequestHandler =>
  (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// task.routes.ts
router.post('/', asyncHandler(taskController.createTask));
```

- Controllers/services just `throw` typed errors (`NotFoundError`, `ValidationError`, etc.) — never catch unless doing something specific (e.g. retry, fallback value).
- The centralized error middleware (`shared/middleware/error-handler.ts`) is the **only** place that catches, logs, and formats the error response — using the standard envelope above. A single unhandled/unexpected error there still returns a safe `500` instead of crashing the process.
