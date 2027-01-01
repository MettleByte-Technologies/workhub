/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = (pgm) => {
  pgm.sql(`
-- 1. Add Slack reminders setting to company
ALTER TABLE public.company
ADD COLUMN IF NOT EXISTS slack_reminders_enabled BOOLEAN NOT NULL DEFAULT false;

-- 2. Create work_log_reminder_log table
CREATE TABLE IF NOT EXISTS public.work_log_reminder_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.company(id),
  employee_id UUID NOT NULL REFERENCES public.employee(id),
  reminder_date DATE NOT NULL,
  missing_dates DATE[] NOT NULL,
  channel VARCHAR(20) NOT NULL CHECK (channel IN ('email', 'slack')),
  status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'sent', 'failed')),
  fallback_from VARCHAR(20) NULL,
  error_message TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_work_log_reminder_employee_date UNIQUE (employee_id, reminder_date)
);

CREATE INDEX IF NOT EXISTS idx_work_log_reminder_log_company_date
ON public.work_log_reminder_log (company_id, reminder_date);

-- 3. Settings read/update functions/procedures
CREATE OR REPLACE FUNCTION public.sp_get_reminder_settings(
  p_company_id UUID
)
RETURNS TABLE (
  slack_reminders_enabled BOOLEAN
)
LANGUAGE sql
AS $function$
  SELECT c.slack_reminders_enabled
  FROM public.company c
  WHERE c.id = p_company_id
    AND c.is_deleted = false;
$function$;

CREATE OR REPLACE PROCEDURE public.sp_update_reminder_settings(
  IN p_company_id UUID,
  IN p_slack_reminders_enabled BOOLEAN,
  IN p_modified_by UUID
)
LANGUAGE plpgsql
AS $procedure$
BEGIN
  UPDATE public.company
  SET slack_reminders_enabled = p_slack_reminders_enabled,
      modified_by = p_modified_by,
      modified_at = now()
  WHERE id = p_company_id
    AND is_deleted = false;
END;
$procedure$;

-- 4. Reminder batch lookup functions
CREATE OR REPLACE FUNCTION public.sp_get_companies_for_reminder()
RETURNS TABLE (
  id UUID,
  name VARCHAR,
  slack_reminders_enabled BOOLEAN
)
LANGUAGE sql
AS $function$
  SELECT c.id, c.name, c.slack_reminders_enabled
  FROM public.company c
  WHERE c.is_deleted = false;
$function$;

CREATE OR REPLACE FUNCTION public.sp_get_work_log_reminder_employees(
  p_company_id UUID,
  p_reminder_date DATE
)
RETURNS TABLE (
  employee_id UUID,
  first_name VARCHAR,
  last_name VARCHAR,
  email VARCHAR,
  joining_date DATE
)
LANGUAGE sql
AS $function$
  SELECT
    e.id AS employee_id,
    e.first_name,
    e.last_name,
    u.email,
    e.joining_date
  FROM public.employee e
  JOIN public.app_user u ON u.id = e.user_id
  WHERE e.company_id = p_company_id
    AND e.is_deleted = false
    AND u.is_deleted = false
    AND u.status = 'active'
    AND NOT EXISTS (
      SELECT 1
      FROM public.work_log_reminder_log r
      WHERE r.employee_id = e.id
        AND r.reminder_date = p_reminder_date
        AND (
          r.status = 'sent'
          OR (
            r.status = 'pending'
            AND r.updated_at > now() - interval '10 minutes'
          )
        )
    );
$function$;

CREATE OR REPLACE FUNCTION public.sp_get_work_log_reminder_holidays(
  p_company_id UUID,
  p_from_date DATE,
  p_to_date DATE
)
RETURNS TABLE (
  holiday_date DATE
)
LANGUAGE sql
AS $function$
  SELECT h.holiday_date
  FROM public.holiday h
  WHERE h.company_id = p_company_id
    AND h.is_deleted = false
    AND h.holiday_date BETWEEN p_from_date AND p_to_date;
$function$;

CREATE OR REPLACE FUNCTION public.sp_get_work_log_reminder_logs(
  p_company_id UUID,
  p_from_date DATE,
  p_to_date DATE
)
RETURNS TABLE (
  employee_id UUID,
  log_date DATE
)
LANGUAGE sql
AS $function$
  SELECT wl.employee_id, wl.log_date
  FROM public.work_log wl
  JOIN public.employee e ON e.id = wl.employee_id
  WHERE e.company_id = p_company_id
    AND e.is_deleted = false
    AND wl.is_deleted = false
    AND wl.log_date BETWEEN p_from_date AND p_to_date;
$function$;

CREATE OR REPLACE FUNCTION public.sp_get_work_log_reminder_leaves(
  p_company_id UUID,
  p_from_date DATE,
  p_to_date DATE
)
RETURNS TABLE (
  employee_id UUID,
  from_date DATE,
  to_date DATE,
  total_days NUMERIC
)
LANGUAGE sql
AS $function$
  SELECT lr.employee_id, lr.from_date, lr.to_date, lr.total_days
  FROM public.leave_request lr
  JOIN public.employee e ON e.id = lr.employee_id
  WHERE e.company_id = p_company_id
    AND e.is_deleted = false
    AND lr.is_deleted = false
    AND lr.status IN ('pending', 'approved')
    AND daterange(lr.from_date, lr.to_date, '[]') && daterange(p_from_date, p_to_date, '[]');
$function$;

-- 5. Atomic claim & finalize procedures (allows retrying 'failed' or stale 'pending' > 10m)
CREATE OR REPLACE PROCEDURE public.sp_claim_work_log_reminder(
  IN p_company_id UUID,
  IN p_employee_id UUID,
  IN p_reminder_date DATE,
  IN p_missing_dates DATE[],
  IN p_channel VARCHAR,
  OUT p_reminder_id UUID
)
LANGUAGE plpgsql
AS $procedure$
BEGIN
  p_reminder_id := NULL;

  INSERT INTO public.work_log_reminder_log (
    company_id,
    employee_id,
    reminder_date,
    missing_dates,
    channel,
    status
  )
  VALUES (
    p_company_id,
    p_employee_id,
    p_reminder_date,
    p_missing_dates,
    p_channel,
    'pending'
  )
  ON CONFLICT (employee_id, reminder_date) DO UPDATE
    SET missing_dates = EXCLUDED.missing_dates,
        channel = EXCLUDED.channel,
        status = 'pending',
        fallback_from = NULL,
        error_message = NULL,
        updated_at = now()
  WHERE public.work_log_reminder_log.status = 'failed'
     OR (
       public.work_log_reminder_log.status = 'pending'
       AND public.work_log_reminder_log.updated_at <= now() - interval '10 minutes'
     )
  RETURNING id INTO p_reminder_id;
END;
$procedure$;

CREATE OR REPLACE PROCEDURE public.sp_finalize_work_log_reminder(
  IN p_reminder_id UUID,
  IN p_channel VARCHAR,
  IN p_status VARCHAR,
  IN p_fallback_from VARCHAR,
  IN p_error_message TEXT
)
LANGUAGE plpgsql
AS $procedure$
BEGIN
  UPDATE public.work_log_reminder_log
  SET channel = p_channel,
      status = p_status,
      fallback_from = p_fallback_from,
      error_message = p_error_message,
      updated_at = now()
  WHERE id = p_reminder_id;
END;
$procedure$;
  `);
};

exports.down = (pgm) => {
  pgm.sql(`
DROP PROCEDURE IF EXISTS public.sp_finalize_work_log_reminder(UUID, VARCHAR, VARCHAR, VARCHAR, TEXT);
DROP PROCEDURE IF EXISTS public.sp_claim_work_log_reminder(UUID, UUID, DATE, DATE[], VARCHAR, UUID);
DROP FUNCTION IF EXISTS public.sp_get_work_log_reminder_leaves(UUID, DATE, DATE);
DROP FUNCTION IF EXISTS public.sp_get_work_log_reminder_logs(UUID, DATE, DATE);
DROP FUNCTION IF EXISTS public.sp_get_work_log_reminder_holidays(UUID, DATE, DATE);
DROP FUNCTION IF EXISTS public.sp_get_work_log_reminder_employees(UUID, DATE);
DROP FUNCTION IF EXISTS public.sp_get_companies_for_reminder();
DROP PROCEDURE IF EXISTS public.sp_update_reminder_settings(UUID, BOOLEAN, UUID);
DROP FUNCTION IF EXISTS public.sp_get_reminder_settings(UUID);
DROP TABLE IF EXISTS public.work_log_reminder_log;
ALTER TABLE public.company DROP COLUMN IF EXISTS slack_reminders_enabled;
  `);
};
