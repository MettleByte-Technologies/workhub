/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
    pgm.sql(`DROP FUNCTION IF EXISTS public.sp_get_tasks(uuid, uuid, task_status, task_priority, uuid, date, date, character varying, character varying, character varying, integer, integer);

CREATE OR REPLACE FUNCTION public.sp_get_tasks(
	p_company_id uuid,
	p_project_id uuid DEFAULT NULL::uuid,
	p_status task_status DEFAULT NULL::task_status,
	p_priority task_priority DEFAULT NULL::task_priority,
	p_assignee_id uuid DEFAULT NULL::uuid,
	p_from_date date DEFAULT NULL::date,
	p_to_date date DEFAULT NULL::date,
	p_search character varying DEFAULT NULL::character varying,
	p_sort_by character varying DEFAULT 'due_date'::character varying,
	p_sort_order character varying DEFAULT 'asc'::character varying,
	p_limit integer DEFAULT 20,
	p_offset integer DEFAULT 0)
    RETURNS TABLE(
      task_id uuid, 
      project_id uuid, 
      project_name character varying, 
      name character varying, 
      description text, 
      priority task_priority, 
      status task_status, 
      due_date date, 
      assignees jsonb,
      total_count bigint
    ) 
    LANGUAGE 'sql'
    COST 100
    VOLATILE PARALLEL UNSAFE
    ROWS 1000
AS $BODY$
  SELECT t.id, t.project_id, p.name, t.name, t.description, t.priority, t.status, t.due_date,
         COALESCE(
           jsonb_agg(
             jsonb_build_object(
               'id', e.id,
               'name', e.first_name || ' ' || e.last_name,
               'photo_url', e.photo_url
             )
           ) FILTER (WHERE ta.is_deleted = false),
           '[]'::jsonb
         ) AS assignees,
         COUNT(*) OVER() AS total_count
  FROM task t
  JOIN project p ON p.id = t.project_id
  LEFT JOIN task_assignee ta ON ta.task_id = t.id AND ta.is_deleted = false
  LEFT JOIN employee e ON e.id = ta.employee_id
  WHERE t.is_deleted = false
  	AND p.company_id = p_company_id
    AND (p_project_id IS NULL OR t.project_id = p_project_id)
    AND (p_status IS NULL OR t.status = p_status)
    AND (p_priority IS NULL OR t.priority = p_priority)
    AND (p_assignee_id IS NULL OR ta.employee_id = p_assignee_id)
    AND (p_from_date IS NULL OR t.due_date >= p_from_date)
    AND (p_to_date IS NULL OR t.due_date <= p_to_date)
    AND (p_search IS NULL OR t.name ILIKE '%' || p_search || '%' OR t.description ILIKE '%' || p_search || '%')
  GROUP BY t.id, t.project_id, p.name, t.name, t.description, t.priority, t.status, t.due_date
  ORDER BY
    CASE WHEN p_sort_order = 'asc' THEN
      CASE 
        WHEN p_sort_by = 'name' THEN t.name
        WHEN p_sort_by = 'project_name' OR p_sort_by = 'projectName' THEN p.name
        WHEN p_sort_by = 'status' THEN t.status::text
        WHEN p_sort_by = 'priority' THEN t.priority::text
      END
    END ASC,
    CASE WHEN p_sort_order = 'desc' THEN
      CASE 
        WHEN p_sort_by = 'name' THEN t.name
        WHEN p_sort_by = 'project_name' OR p_sort_by = 'projectName' THEN p.name
        WHEN p_sort_by = 'status' THEN t.status::text
        WHEN p_sort_by = 'priority' THEN t.priority::text
      END
    END DESC,
    CASE WHEN p_sort_order = 'asc' THEN
      CASE WHEN p_sort_by = 'due_date' OR p_sort_by = 'dueDate' THEN t.due_date END
    END ASC,
    CASE WHEN p_sort_order = 'desc' THEN
      CASE WHEN p_sort_by = 'due_date' OR p_sort_by = 'dueDate' THEN t.due_date END
    END DESC,
    CASE WHEN p_sort_by IS NULL OR p_sort_by = '' THEN t.due_date END ASC,
    CASE WHEN p_sort_by IS NULL OR p_sort_by = '' THEN t.priority END DESC
  LIMIT p_limit OFFSET p_offset;
$BODY$;` )
};

exports.down = pgm => {
    pgm.sql(`DROP FUNCTION IF EXISTS public.sp_get_tasks(uuid, uuid, task_status, task_priority, uuid, date, date, character varying, character varying, character varying, integer, integer)`);
};
