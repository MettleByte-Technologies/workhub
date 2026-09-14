/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
    pgm.sql(`DROP FUNCTION IF EXISTS public.sp_get_work_log_by_id(uuid);

CREATE OR REPLACE FUNCTION public.sp_get_work_log_by_id(
	p_work_log_id uuid)
    RETURNS TABLE(work_log_id uuid, employee_id uuid, log_date date, entry_time timestamp with time zone, exit_time timestamp with time zone, break_minutes integer, worked_hours numeric, summary text, projects jsonb) 
    LANGUAGE 'sql'
    COST 100
    VOLATILE PARALLEL UNSAFE
    ROWS 1000

AS $BODY$
  SELECT wl.id, wl.employee_id, wl.log_date, wl.entry_time, wl.exit_time,
         wl.break_minutes, wl.worked_hours, wl.summary,
         COALESCE(
           (SELECT jsonb_agg(jsonb_build_object(
              'detailId', wlpd.id,
              'projectId', wlpd.project_id,
              'projectName', p.name,
              'projectSummary', wlpd.project_summary,
			  'startTime',wlpd.start_time,
			  'endTime',wlpd.end_time,
			  'hours',wlpd.hours
            ))
            FROM work_log_project_detail wlpd
            JOIN project p ON p.id = wlpd.project_id
            WHERE wlpd.work_log_id = wl.id AND wlpd.is_deleted = false
           ), '[]'::jsonb
         ) AS projects
  FROM work_log wl
  WHERE wl.id = p_work_log_id AND wl.is_deleted = false;
$BODY$;`)
};

exports.down = pgm => {
};
