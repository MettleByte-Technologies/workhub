/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
    pgm.sql(`DROP FUNCTION IF EXISTS public.sp_get_project_work_logs(uuid, uuid, date, date, integer, integer);

CREATE OR REPLACE FUNCTION public.sp_get_project_work_logs(
	p_project_id uuid,
	p_employee_id uuid DEFAULT NULL::uuid,
	p_from_date date DEFAULT NULL::date,
	p_to_date date DEFAULT NULL::date,
	p_limit integer DEFAULT 20,
	p_offset integer DEFAULT 0)
    RETURNS TABLE(
      work_log_id uuid,
      log_date date,
      employee_id uuid,
      first_name character varying,
      last_name character varying,
      email character varying,
      avatar_url text,
      start_time time without time zone,  -- <--- ADDED
      end_time time without time zone,    -- <--- ADDED
      hours numeric,
      project_summary text,
      total_count bigint
    ) 
    LANGUAGE 'sql'
    COST 100
    VOLATILE PARALLEL UNSAFE
    ROWS 1000

AS $BODY$
  SELECT wl.id, wl.log_date, e.id, e.first_name, e.last_name, u.email, e.photo_url,
         wlpd.start_time, wlpd.end_time,  -- <--- ADDED
         wlpd.hours, wlpd.project_summary,
         COUNT(*) OVER() AS total_count
  FROM work_log wl
  JOIN work_log_project_detail wlpd ON wlpd.work_log_id = wl.id AND wlpd.is_deleted = false
  JOIN employee e ON e.id = wl.employee_id
  JOIN app_user u ON u.id = e.user_id
  WHERE wlpd.project_id = p_project_id
    AND wl.is_deleted = false
    AND (p_employee_id IS NULL OR wl.employee_id = p_employee_id)
    AND (p_from_date IS NULL OR wl.log_date >= p_from_date)
    AND (p_to_date IS NULL OR wl.log_date <= p_to_date)
  ORDER BY wl.log_date DESC
  LIMIT p_limit OFFSET p_offset;
$BODY$;`)
};

exports.down = pgm => {};
