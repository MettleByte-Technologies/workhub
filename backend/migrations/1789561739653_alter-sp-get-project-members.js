/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
    pgm.sql(`DROP FUNCTION IF EXISTS public.sp_get_project_members(uuid);

CREATE OR REPLACE FUNCTION public.sp_get_project_members(
	p_project_id uuid)
    RETURNS TABLE(member_id uuid, employee_id uuid, employee_code integer, first_name character varying, last_name character varying, email character varying, photo_url text, designation character varying) 
    LANGUAGE 'sql'
    COST 100
    VOLATILE PARALLEL UNSAFE
    ROWS 1000

AS $BODY$
  SELECT pm.id, pm.employee_id, e.employee_id, e.first_name, e.last_name, u.email, e.photo_url, e.designation
  FROM project_member pm
  JOIN employee e ON e.id = pm.employee_id
  JOIN app_user u ON u.id = e.user_id
  WHERE pm.project_id = p_project_id AND pm.is_deleted = false
  ORDER BY e.first_name, e.last_name;
$BODY$;`)
};

exports.down = pgm => {
};
