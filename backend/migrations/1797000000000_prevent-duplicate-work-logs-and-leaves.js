/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
  pgm.sql(`
-- 1. Safe read-only pre-flight checks (never auto-deletes approved or live data)
DO $$
DECLARE
  v_dup_wl_count INTEGER;
  v_overlap_lr_count INTEGER;
  v_invalid_lr_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_dup_wl_count
  FROM (
    SELECT employee_id, log_date
    FROM public.work_log
    WHERE is_deleted = false
    GROUP BY employee_id, log_date
    HAVING COUNT(*) > 1
  ) t;

  IF v_dup_wl_count > 0 THEN
    RAISE EXCEPTION
      'Cannot create idx_work_log_employee_date_active: found % duplicate active (employee_id, log_date) group(s) in work_log. Run backend/db/check_duplicates_supabase.sql to inspect and resolve first.',
      v_dup_wl_count;
  END IF;

  SELECT COUNT(*) INTO v_invalid_lr_count
  FROM public.leave_request
  WHERE from_date > to_date;

  IF v_invalid_lr_count > 0 THEN
    RAISE EXCEPTION
      'Cannot create chk_leave_request_date_order: found % leave_request row(s) with from_date > to_date. Run backend/db/check_duplicates_supabase.sql to inspect and resolve first.',
      v_invalid_lr_count;
  END IF;

  SELECT COUNT(*) INTO v_overlap_lr_count
  FROM public.leave_request a
  JOIN public.leave_request b
    ON a.employee_id = b.employee_id
   AND a.id < b.id
   AND a.is_deleted = false
   AND b.is_deleted = false
   AND daterange(a.from_date, a.to_date, '[]') && daterange(b.from_date, b.to_date, '[]');

  IF v_overlap_lr_count > 0 THEN
    RAISE EXCEPTION
      'Cannot create excl_leave_request_employee_dates_active: found % overlapping active leave_request pair(s). Run backend/db/check_duplicates_supabase.sql to inspect and resolve first.',
      v_overlap_lr_count;
  END IF;
END $$;

-- 2. Partial unique index on work_log (1 non-deleted log per employee per log_date, incl. rejected)
CREATE UNIQUE INDEX IF NOT EXISTS idx_work_log_employee_date_active
ON public.work_log (employee_id, log_date)
WHERE is_deleted = false;

-- 3. Enable btree_gist and add date order + GiST exclusion constraint on leave_request
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE public.leave_request
ADD CONSTRAINT chk_leave_request_date_order CHECK (from_date <= to_date);

ALTER TABLE public.leave_request
ADD CONSTRAINT excl_leave_request_employee_dates_active
EXCLUDE USING gist (
  employee_id WITH =,
  daterange(from_date, to_date, '[]') WITH &&
)
WHERE (is_deleted = false);

-- 4. Update sp_create_work_log to check duplicate active work log explicitly
CREATE OR REPLACE PROCEDURE public.sp_create_work_log(
  IN p_employee_id uuid,
  IN p_log_date date,
  IN p_entry_time timestamp with time zone,
  IN p_exit_time timestamp with time zone,
  IN p_break_minutes integer,
  IN p_summary text,
  IN p_project_details jsonb,
  IN p_created_by uuid,
  OUT p_work_log_id uuid
)
LANGUAGE plpgsql
AS $procedure$
DECLARE
  v_worked_hours NUMERIC;
  v_project RECORD;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.work_log
    WHERE employee_id = p_employee_id
      AND log_date = p_log_date
      AND is_deleted = false
  ) THEN
    RAISE EXCEPTION 'A work log already exists for this date. Please edit or delete the existing entry instead.'
      USING ERRCODE = '23505', CONSTRAINT = 'idx_work_log_employee_date_active';
  END IF;

  v_worked_hours := ROUND((EXTRACT(EPOCH FROM (p_exit_time - p_entry_time)) - (p_break_minutes * 60)) / 3600.0, 2);

  INSERT INTO work_log (
    employee_id, log_date, entry_time, exit_time, break_minutes, worked_hours, summary, created_by
  )
  VALUES (
    p_employee_id, p_log_date, p_entry_time, p_exit_time, p_break_minutes, v_worked_hours, p_summary, p_created_by
  )
  RETURNING id INTO p_work_log_id;

  IF p_project_details IS NOT NULL THEN
    FOR v_project IN
      SELECT * FROM jsonb_to_recordset(p_project_details) AS x(
        project_id UUID,
        project_summary TEXT,
        start_time TIME,
        end_time TIME,
        hours NUMERIC
      )
    LOOP
      INSERT INTO work_log_project_detail (
        work_log_id, project_id, project_summary, start_time, end_time, hours, created_by
      )
      VALUES (
        p_work_log_id, v_project.project_id, v_project.project_summary,
        v_project.start_time, v_project.end_time, v_project.hours, p_created_by
      );
    END LOOP;
  END IF;
END;
$procedure$;

-- 5. Update sp_update_work_log: allow resubmitting rejected logs (resets to pending) with conflict check
CREATE OR REPLACE PROCEDURE public.sp_update_work_log(
  IN p_work_log_id uuid,
  IN p_entry_time timestamp with time zone,
  IN p_exit_time timestamp with time zone,
  IN p_break_minutes integer,
  IN p_summary text,
  IN p_project_details jsonb,
  IN p_modified_by uuid
)
LANGUAGE plpgsql
AS $procedure$
DECLARE
  v_worked_hours NUMERIC;
  v_project RECORD;
  v_employee_id UUID;
  v_log_date DATE;
  v_current_status work_log_status;
BEGIN
  SELECT employee_id, log_date, status
  INTO v_employee_id, v_log_date, v_current_status
  FROM public.work_log
  WHERE id = p_work_log_id AND is_deleted = false;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Work log not found or already deleted';
  END IF;

  IF v_current_status = 'rejected' THEN
    IF EXISTS (
      SELECT 1
      FROM public.work_log
      WHERE employee_id = v_employee_id
        AND log_date = v_log_date
        AND id <> p_work_log_id
        AND is_deleted = false
    ) THEN
      RAISE EXCEPTION 'A work log already exists for this date. Please edit or delete the existing entry instead.'
        USING ERRCODE = '23505', CONSTRAINT = 'idx_work_log_employee_date_active';
    END IF;
  END IF;

  v_worked_hours := ROUND((EXTRACT(EPOCH FROM (p_exit_time - p_entry_time)) - (p_break_minutes * 60)) / 3600.0, 2);

  UPDATE work_log
  SET entry_time = p_entry_time,
      exit_time = p_exit_time,
      break_minutes = p_break_minutes,
      worked_hours = v_worked_hours,
      summary = p_summary,
      status = CASE WHEN v_current_status = 'rejected' THEN 'pending'::work_log_status ELSE status END,
      approved_by = CASE WHEN v_current_status = 'rejected' THEN NULL ELSE approved_by END,
      approved_at = CASE WHEN v_current_status = 'rejected' THEN NULL ELSE approved_at END,
      modified_at = now(),
      modified_by = p_modified_by
  WHERE id = p_work_log_id AND is_deleted = false;

  UPDATE work_log_project_detail
  SET is_deleted = true,
      modified_at = now(),
      modified_by = p_modified_by
  WHERE work_log_id = p_work_log_id AND is_deleted = false;

  IF p_project_details IS NOT NULL THEN
    FOR v_project IN
      SELECT * FROM jsonb_to_recordset(p_project_details) AS x(
        project_id UUID,
        project_summary TEXT,
        start_time TIME,
        end_time TIME,
        hours NUMERIC
      )
    LOOP
      INSERT INTO work_log_project_detail (
        work_log_id, project_id, project_summary, start_time, end_time, hours, created_by
      )
      VALUES (
        p_work_log_id, v_project.project_id, v_project.project_summary,
        v_project.start_time, v_project.end_time, v_project.hours, p_modified_by
      );
    END LOOP;
  END IF;
END;
$procedure$;

-- 6. Update sp_add_leave_request with date-order and inclusive overlap check
CREATE OR REPLACE PROCEDURE public.sp_add_leave_request(
  IN p_employee_id uuid,
  IN p_from_date date,
  IN p_to_date date,
  IN p_total_days numeric,
  IN p_reason text,
  IN p_created_by uuid,
  OUT p_id uuid
)
LANGUAGE plpgsql
AS $procedure$
BEGIN
  IF p_from_date > p_to_date THEN
    RAISE EXCEPTION 'From date cannot be after to date.'
      USING ERRCODE = '22007';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.leave_request lr
    WHERE lr.employee_id = p_employee_id
      AND lr.is_deleted = false
      AND daterange(lr.from_date, lr.to_date, '[]') && daterange(p_from_date, p_to_date, '[]')
  ) THEN
    RAISE EXCEPTION 'A leave request already exists for overlapping dates. Please edit or delete the existing entry instead.'
      USING ERRCODE = '23P01', CONSTRAINT = 'excl_leave_request_employee_dates_active';
  END IF;

  INSERT INTO leave_request (employee_id, from_date, to_date, total_days, reason, created_by)
  VALUES (p_employee_id, p_from_date, p_to_date, p_total_days, p_reason, p_created_by)
  RETURNING id INTO p_id;
END;
$procedure$;

-- 7. Update sp_update_leave_request: allow pending & rejected (reset rejected -> pending) with overlap check
CREATE OR REPLACE PROCEDURE public.sp_update_leave_request(
  IN p_id uuid,
  IN p_from_date date,
  IN p_to_date date,
  IN p_total_days numeric,
  IN p_reason text,
  IN p_modified_by uuid
)
LANGUAGE plpgsql
AS $procedure$
DECLARE
  v_employee_id UUID;
  v_current_status leave_status;
BEGIN
  IF p_from_date > p_to_date THEN
    RAISE EXCEPTION 'From date cannot be after to date.'
      USING ERRCODE = '22007';
  END IF;

  SELECT employee_id, status
  INTO v_employee_id, v_current_status
  FROM public.leave_request
  WHERE id = p_id AND is_deleted = false AND status IN ('pending', 'rejected');

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Leave request not found, already deleted, or already approved';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.leave_request lr
    WHERE lr.employee_id = v_employee_id
      AND lr.id <> p_id
      AND lr.is_deleted = false
      AND daterange(lr.from_date, lr.to_date, '[]') && daterange(p_from_date, p_to_date, '[]')
  ) THEN
    RAISE EXCEPTION 'A leave request already exists for overlapping dates. Please edit or delete the existing entry instead.'
      USING ERRCODE = '23P01', CONSTRAINT = 'excl_leave_request_employee_dates_active';
  END IF;

  UPDATE leave_request
  SET from_date = p_from_date,
      to_date = p_to_date,
      total_days = p_total_days,
      reason = p_reason,
      status = CASE WHEN v_current_status = 'rejected' THEN 'pending'::leave_status ELSE status END,
      approved_by = CASE WHEN v_current_status = 'rejected' THEN NULL ELSE approved_by END,
      approved_at = CASE WHEN v_current_status = 'rejected' THEN NULL ELSE approved_at END,
      modified_at = now(),
      modified_by = p_modified_by
  WHERE id = p_id AND is_deleted = false AND status IN ('pending', 'rejected');
END;
$procedure$;

-- 8. Fix sp_bulk_import_leaves: inclusive daterange overlap check & pending+approved status filter
CREATE OR REPLACE FUNCTION public.sp_bulk_import_leaves(
  p_leaves jsonb,
  p_company_id uuid,
  p_admin_id uuid
)
RETURNS TABLE(csv_email text, import_status text, error_message text)
LANGUAGE plpgsql
AS $function$
BEGIN
  RETURN QUERY
  WITH parsed_input AS (
    SELECT
      (item->>'email') AS email,
      (item->>'from_date')::DATE AS from_date,
      (item->>'to_date')::DATE AS to_date,
      (item->>'total_days')::NUMERIC AS total_days,
      (item->>'reason') AS reason
    FROM jsonb_array_elements(p_leaves) AS item
  ),
  resolved_employees AS (
    SELECT
      pi.email,
      pi.from_date,
      pi.to_date,
      pi.total_days,
      pi.reason,
      e.id AS employee_id,
      CASE
        WHEN e.id IS NULL THEN 'failed'
        WHEN pi.from_date > pi.to_date THEN 'failed'
        ELSE 'pending_check'
      END AS status,
      CASE
        WHEN e.id IS NULL THEN 'Employee email not found in this company'
        WHEN pi.from_date > pi.to_date THEN 'From date cannot be after to date'
        ELSE NULL
      END AS error_message
    FROM parsed_input pi
    LEFT JOIN app_user u
      ON LOWER(u.email) = LOWER(pi.email)
     AND u.company_id = p_company_id
     AND u.is_deleted = false
     AND u.status = 'active'
    LEFT JOIN employee e
      ON e.user_id = u.id
     AND e.is_deleted = false
  ),
  overlap_checks AS (
    SELECT
      re.email,
      re.from_date,
      re.to_date,
      re.total_days,
      re.reason,
      re.employee_id,
      CASE
        WHEN re.status = 'failed' THEN 'failed'
        WHEN EXISTS (
          SELECT 1
          FROM leave_request lr
          WHERE lr.employee_id = re.employee_id
            AND lr.is_deleted = false
            AND daterange(lr.from_date, lr.to_date, '[]') && daterange(re.from_date, re.to_date, '[]')
        ) THEN 'failed'
        ELSE 'success'
      END AS status,
      CASE
        WHEN re.status = 'failed' THEN re.error_message
        WHEN EXISTS (
          SELECT 1
          FROM leave_request lr
          WHERE lr.employee_id = re.employee_id
            AND lr.is_deleted = false
            AND daterange(lr.from_date, lr.to_date, '[]') && daterange(re.from_date, re.to_date, '[]')
        ) THEN 'Overlaps with an existing leave request (pending, approved, or rejected)'
        ELSE NULL
      END AS error_message
    FROM resolved_employees re
  ),
  insertions AS (
    INSERT INTO leave_request (
      employee_id,
      from_date,
      to_date,
      total_days,
      reason,
      status,
      approved_by,
      approved_at,
      created_by
    )
    SELECT
      oc.employee_id,
      oc.from_date,
      oc.to_date,
      oc.total_days,
      oc.reason,
      'approved'::leave_status,
      p_admin_id,
      now(),
      p_admin_id
    FROM overlap_checks oc
    WHERE oc.status = 'success'
    RETURNING id
  )
  SELECT
    oc.email,
    oc.status,
    COALESCE(oc.error_message, 'Successfully imported')
  FROM overlap_checks oc;
END;
$function$;
  `);
};

exports.down = pgm => {
  pgm.sql(`
ALTER TABLE public.leave_request DROP CONSTRAINT IF EXISTS excl_leave_request_employee_dates_active;
ALTER TABLE public.leave_request DROP CONSTRAINT IF EXISTS chk_leave_request_date_order;
DROP INDEX IF EXISTS public.idx_work_log_employee_date_active;

CREATE OR REPLACE PROCEDURE public.sp_create_work_log(
  IN p_employee_id uuid,
  IN p_log_date date,
  IN p_entry_time timestamp with time zone,
  IN p_exit_time timestamp with time zone,
  IN p_break_minutes integer,
  IN p_summary text,
  IN p_project_details jsonb,
  IN p_created_by uuid,
  OUT p_work_log_id uuid
)
LANGUAGE plpgsql
AS $procedure$
DECLARE
  v_worked_hours NUMERIC;
  v_project RECORD;
BEGIN
  v_worked_hours := ROUND((EXTRACT(EPOCH FROM (p_exit_time - p_entry_time)) - (p_break_minutes * 60)) / 3600.0, 2);

  INSERT INTO work_log (
    employee_id, log_date, entry_time, exit_time, break_minutes, worked_hours, summary, created_by
  )
  VALUES (
    p_employee_id, p_log_date, p_entry_time, p_exit_time, p_break_minutes, v_worked_hours, p_summary, p_created_by
  )
  RETURNING id INTO p_work_log_id;

  IF p_project_details IS NOT NULL THEN
    FOR v_project IN
      SELECT * FROM jsonb_to_recordset(p_project_details) AS x(
        project_id UUID,
        project_summary TEXT,
        start_time TIME,
        end_time TIME,
        hours NUMERIC
      )
    LOOP
      INSERT INTO work_log_project_detail (
        work_log_id, project_id, project_summary, start_time, end_time, hours, created_by
      )
      VALUES (
        p_work_log_id, v_project.project_id, v_project.project_summary,
        v_project.start_time, v_project.end_time, v_project.hours, p_created_by
      );
    END LOOP;
  END IF;
END;
$procedure$;

CREATE OR REPLACE PROCEDURE public.sp_update_work_log(
  IN p_work_log_id uuid,
  IN p_entry_time timestamp with time zone,
  IN p_exit_time timestamp with time zone,
  IN p_break_minutes integer,
  IN p_summary text,
  IN p_project_details jsonb,
  IN p_modified_by uuid
)
LANGUAGE plpgsql
AS $procedure$
DECLARE
  v_worked_hours NUMERIC;
  v_project RECORD;
BEGIN
  v_worked_hours := ROUND((EXTRACT(EPOCH FROM (p_exit_time - p_entry_time)) - (p_break_minutes * 60)) / 3600.0, 2);

  UPDATE work_log
  SET entry_time = p_entry_time,
      exit_time = p_exit_time,
      break_minutes = p_break_minutes,
      worked_hours = v_worked_hours,
      summary = p_summary,
      modified_at = now(),
      modified_by = p_modified_by
  WHERE id = p_work_log_id AND is_deleted = false;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Work log not found or already deleted';
  END IF;

  UPDATE work_log_project_detail
  SET is_deleted = true,
      modified_at = now(),
      modified_by = p_modified_by
  WHERE work_log_id = p_work_log_id AND is_deleted = false;

  IF p_project_details IS NOT NULL THEN
    FOR v_project IN
      SELECT * FROM jsonb_to_recordset(p_project_details) AS x(project_id UUID, project_summary TEXT)
    LOOP
      INSERT INTO work_log_project_detail (work_log_id, project_id, project_summary, created_by)
      VALUES (p_work_log_id, v_project.project_id, v_project.project_summary, p_modified_by);
    END LOOP;
  END IF;
END;
$procedure$;

CREATE OR REPLACE PROCEDURE public.sp_add_leave_request(
  IN p_employee_id uuid,
  IN p_from_date date,
  IN p_to_date date,
  IN p_total_days numeric,
  IN p_reason text,
  IN p_created_by uuid,
  OUT p_id uuid
)
LANGUAGE plpgsql
AS $procedure$
BEGIN
  INSERT INTO leave_request (employee_id, from_date, to_date, total_days, reason, created_by)
  VALUES (p_employee_id, p_from_date, p_to_date, p_total_days, p_reason, p_created_by)
  RETURNING id INTO p_id;
END;
$procedure$;

CREATE OR REPLACE PROCEDURE public.sp_update_leave_request(
  IN p_id uuid,
  IN p_from_date date,
  IN p_to_date date,
  IN p_total_days numeric,
  IN p_reason text,
  IN p_modified_by uuid
)
LANGUAGE plpgsql
AS $procedure$
BEGIN
  UPDATE leave_request
  SET from_date = p_from_date,
      to_date = p_to_date,
      total_days = p_total_days,
      reason = p_reason,
      modified_at = now(),
      modified_by = p_modified_by
  WHERE id = p_id AND is_deleted = false AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Leave request not found, already deleted, or already approved/rejected';
  END IF;
END;
$procedure$;

CREATE OR REPLACE FUNCTION public.sp_bulk_import_leaves(
  p_leaves jsonb,
  p_company_id uuid,
  p_admin_id uuid
)
RETURNS TABLE(csv_email text, import_status text, error_message text)
LANGUAGE plpgsql
AS $function$
BEGIN
  RETURN QUERY
  WITH parsed_input AS (
    SELECT
      (item->>'email') AS email,
      (item->>'from_date')::DATE AS from_date,
      (item->>'to_date')::DATE AS to_date,
      (item->>'total_days')::NUMERIC AS total_days,
      (item->>'reason') AS reason
    FROM jsonb_array_elements(p_leaves) AS item
  ),
  resolved_employees AS (
    SELECT
      pi.email,
      pi.from_date,
      pi.to_date,
      pi.total_days,
      pi.reason,
      e.id AS employee_id,
      CASE
        WHEN e.id IS NULL THEN 'failed'
        ELSE 'pending_check'
      END AS status,
      CASE
        WHEN e.id IS NULL THEN 'Employee email not found in this company'
        ELSE NULL
      END AS error_message
    FROM parsed_input pi
    LEFT JOIN app_user u ON LOWER(u.email) = LOWER(pi.email) AND u.company_id = p_company_id AND u.is_deleted = false AND u.status = 'active'
    LEFT JOIN employee e ON e.user_id = u.id AND e.is_deleted = false
  ),
  overlap_checks AS (
    SELECT
      re.email,
      re.from_date,
      re.to_date,
      re.total_days,
      re.reason,
      re.employee_id,
      CASE
        WHEN re.status = 'failed' THEN 'failed'
        WHEN EXISTS (
          SELECT 1 FROM leave_request lr
          WHERE lr.employee_id = re.employee_id
            AND lr.is_deleted = false
            AND lr.status = 'approved'
            AND (lr.from_date, lr.to_date) OVERLAPS (re.from_date, re.to_date)
        ) THEN 'failed'
        ELSE 'success'
      END AS status,
      CASE
        WHEN re.status = 'failed' THEN re.error_message
        WHEN EXISTS (
          SELECT 1 FROM leave_request lr
          WHERE lr.employee_id = re.employee_id
            AND lr.is_deleted = false
            AND lr.status = 'approved'
            AND (lr.from_date, lr.to_date) OVERLAPS (re.from_date, re.to_date)
        ) THEN 'Overlaps with an existing approved leave request'
        ELSE NULL
      END AS error_message
    FROM resolved_employees re
  ),
  insertions AS (
    INSERT INTO leave_request (
      employee_id, from_date, to_date, total_days, reason, status, approved_by, approved_at, created_by
    )
    SELECT
      oc.employee_id, oc.from_date, oc.to_date, oc.total_days, oc.reason,
      'approved'::leave_status, p_admin_id, now(), p_admin_id
    FROM overlap_checks oc
    WHERE oc.status = 'success'
    RETURNING id
  )
  SELECT oc.email, oc.status, COALESCE(oc.error_message, 'Successfully imported')
  FROM overlap_checks oc;
END;
$function$;
  `);
};
