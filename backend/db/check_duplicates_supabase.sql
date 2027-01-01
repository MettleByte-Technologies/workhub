-- ============================================================================
-- READ-ONLY Duplicate Audit Script for Supabase / Live PostgreSQL
-- ============================================================================
-- Run these queries in the Supabase SQL Editor to inspect existing data
-- BEFORE running migration 1797000000000_prevent-duplicate-work-logs-and-leaves.
-- Nothing in this file modifies data unless you manually uncomment the cleanup
-- templates at the bottom.
-- ============================================================================

-- 1. Check whether btree_gist extension is installed/available
SELECT name, default_version, installed_version
FROM pg_available_extensions
WHERE name = 'btree_gist';

-- 2. Check whether the duplicate-prevention index / constraints already exist
SELECT 'index' AS object_type, indexname AS object_name, indexdef AS definition
FROM pg_indexes
WHERE tablename IN ('work_log', 'leave_request')
  AND indexname = 'idx_work_log_employee_date_active'
UNION ALL
SELECT 'constraint' AS object_type, conname AS object_name, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid IN ('public.work_log'::regclass, 'public.leave_request'::regclass)
  AND conname IN ('chk_leave_request_date_order', 'excl_leave_request_employee_dates_active');

-- 3. Find ALL duplicate non-deleted work logs (same employee_id + log_date, incl. rejected)
WITH dup_groups AS (
  SELECT employee_id, log_date
  FROM public.work_log
  WHERE is_deleted = false
  GROUP BY employee_id, log_date
  HAVING COUNT(*) > 1
)
SELECT
  wl.employee_id,
  e.first_name,
  e.last_name,
  wl.log_date,
  wl.id AS work_log_id,
  wl.status,
  wl.worked_hours,
  wl.entry_time,
  wl.exit_time,
  wl.summary,
  wl.created_at
FROM public.work_log wl
JOIN dup_groups dg
  ON dg.employee_id = wl.employee_id
 AND dg.log_date = wl.log_date
LEFT JOIN public.employee e
  ON e.id = wl.employee_id
WHERE wl.is_deleted = false
ORDER BY wl.employee_id, wl.log_date, wl.created_at ASC;

-- 4. Find ALL overlapping non-deleted leave requests (incl. rejected & touching boundary dates)
SELECT
  a.employee_id,
  e.first_name,
  e.last_name,
  a.id AS leave_a_id,
  a.from_date AS leave_a_from,
  a.to_date AS leave_a_to,
  a.total_days AS leave_a_days,
  a.status AS leave_a_status,
  a.created_at AS leave_a_created_at,
  b.id AS leave_b_id,
  b.from_date AS leave_b_from,
  b.to_date AS leave_b_to,
  b.total_days AS leave_b_days,
  b.status AS leave_b_status,
  b.created_at AS leave_b_created_at
FROM public.leave_request a
JOIN public.leave_request b
  ON a.employee_id = b.employee_id
 AND a.id < b.id
 AND a.is_deleted = false
 AND b.is_deleted = false
 AND daterange(a.from_date, a.to_date, '[]') && daterange(b.from_date, b.to_date, '[]')
LEFT JOIN public.employee e
  ON e.id = a.employee_id
ORDER BY a.employee_id, a.from_date, a.created_at;

-- 5. Find ANY leave requests with invalid date order (from_date > to_date)
SELECT id, employee_id, from_date, to_date, status, is_deleted, created_at
FROM public.leave_request
WHERE from_date > to_date
ORDER BY created_at;

-- ============================================================================
-- OPTIONAL MANUAL CLEANUP TEMPLATES (DO NOT RUN WITHOUT REVIEWING RESULTS!)
-- ============================================================================

-- Soft-delete duplicate work logs by explicit ID after inspecting Query 3:
-- UPDATE public.work_log
-- SET is_deleted = true,
--     modified_at = now()
-- WHERE id IN (
--   '<work_log_id_to_soft_delete_1>',
--   '<work_log_id_to_soft_delete_2>'
-- );

-- Soft-delete overlapping leave requests by explicit ID after inspecting Query 4:
-- UPDATE public.leave_request
-- SET is_deleted = true,
--     modified_at = now()
-- WHERE id IN (
--   '<leave_id_to_soft_delete_1>'
-- );
