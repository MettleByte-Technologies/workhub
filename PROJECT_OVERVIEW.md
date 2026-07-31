# Company Management System — Backend

## What This Is

An internal company management web application that replaces scattered spreadsheets and manual processes with a single, centralized platform. It manages employees, projects, daily work tracking, leaves, and (later) payroll and invoicing for a company.

This is a **multi-tenant-ready** system — every company that signs up gets its own isolated data (employees, projects, etc.), scoped via `company_id`. Currently used by a single company, but designed to support more later.

## Why It Exists

Manual spreadsheet-based tracking of employee work, leaves, and project progress is error-prone and not transparent. This system gives:
- Admins a single place to manage employees, projects, tasks, leaves, and (later) payroll/invoices
- Employees a simple way to log daily work, track assigned tasks, and view their leave balance
- Management visibility into project progress and company operations through dashboards/reports

## User Roles

- **Admin** — manages employees, projects, tasks, holidays, leave approvals, and (later) payroll/invoices/reports. Full control over the company's data.
- **Employee** — views assigned projects/tasks, submits daily work logs, applies for leave, views own leave balance and (later) payslips.

There is no self-registration — an Admin signs up first (creating the company), then invites employees into the system.

## Core Modules

1. **Auth & Company Setup** — Admin signup creates a company; JWT-based auth; Admin invites employees.
2. **User & Employee Management** — CRUD employees, activate/deactivate accounts, assign roles.
3. **Project & Task Management** — Projects have multiple members (employees); tasks belong to a project and can be assigned to multiple employees; tasks support comments and file attachments.
4. **Daily Work Log** — Employees submit one work log entry per work session (date, start/end time, break, summary, optional project/task reference) instead of continuous time tracking. Admins review and approve logs.
5. **Holidays & Leave Management** — Admin manages the company holiday calendar. Employees accrue **1 paid leave per month** (unused leave carries forward month-to-month within the year, resets every new year). Leave balance is calculated dynamically: total leave days taken vs. accrued paid leave, splitting into paid/unpaid used automatically — no manual "paid/unpaid" tagging per request.
6. **Payroll** *(planned, not yet implemented)* — Fixed monthly salary with deductions for unpaid leave, computed from approved work logs and approved leaves.
7. **Invoicing** *(planned, not yet implemented)* — Client invoices, payment status tracking, PDF generation.
8. **Reporting & Dashboards** — Overview of projects, attendance, leaves, and (later) payroll/invoices for management visibility.
9. **Google Sheets Export** *(planned)* — Export project/task data, optionally auto-appending to a connected Google Sheet instead of manual file download.

## Tech Stack

- **Backend**: Node.js, Express, TypeScript
- **Database**: PostgreSQL — all business logic/data access goes through **stored procedures** (no ORM)
- **Validation & Types**: Zod (single source of truth for request/response types, inferred via `z.infer`)
- **Auth**: JWT (access + refresh tokens), bcrypt for password hashing
- **Frontend** (separate repo): React, TypeScript, Zod, shadcn/ui

## Architectural Principles

- **SOLID / OOP** — controllers, services, and repositories are strictly separated by responsibility (see `AI_RULES.md`).
- **Stored-procedure-only data access** — no raw ad-hoc SQL scattered in code; all DB writes/reads go through named procedures (`sp_create_task`, `sp_get_leave_balance`, etc.).
- **Multi-tenant by design** — every top-level entity (employee, project, holiday) is scoped by `company_id`; nested entities (tasks, work logs) inherit company scope through their parent.
- **Audit trail on every table** — `created_at`, `created_by`, `modified_at`, `modified_by`, `is_deleted` (soft delete, never hard delete).
- **Consistent API contract** — every response follows a standard success/error envelope (see `AI_RULES.md`).
- **No scattered try/catch** — centralized error handling via an `asyncHandler` wrapper and a single Express error middleware.

## Related Docs

- `AI_RULES.md` — backend coding conventions, naming, folder structure, and patterns for AI-assisted development.
- `FRONTEND_AI_RULES.md` — equivalent conventions for the frontend repo.
