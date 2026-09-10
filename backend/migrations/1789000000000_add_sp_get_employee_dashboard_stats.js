/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
  pgm.sql(`
    CREATE OR REPLACE FUNCTION sp_get_employee_dashboard_stats(
      p_employee_id UUID,
      p_year INT,
      p_month INT
    )
    RETURNS TABLE(
      leaves_used_ytd NUMERIC,
      leaves_provided NUMERIC,
      leaves_remaining NUMERIC,
      active_tasks INT,
      assigned_projects INT
    )
    LANGUAGE sql AS $$
      WITH leaves_used AS (
        -- Sum all approved leaves from Jan 1 to end of current month
        SELECT COALESCE(SUM(total_days), 0) AS total_used
        FROM leave_request
        WHERE employee_id = p_employee_id
          AND status = 'approved'
          AND is_deleted = false
          AND EXTRACT(YEAR FROM from_date) = p_year
          AND EXTRACT(MONTH FROM from_date) <= p_month
      ),
      adjustments AS (
        -- Sum all credit adjustments for the year
        SELECT COALESCE(SUM(adjustment_days), 0) AS total_adjustment
        FROM leave_adjustment
        WHERE employee_id = p_employee_id
          AND year = p_year
          AND adjustment_days > 0
          AND is_deleted = false
      )
      SELECT 
        lu.total_used,
        (p_month::NUMERIC + a.total_adjustment),  -- 1 per month + adjustments
        (p_month::NUMERIC + a.total_adjustment) - lu.total_used,
        (SELECT COUNT(*)::INT FROM task_assignee ta
         JOIN task t ON t.id = ta.task_id
         WHERE ta.employee_id = p_employee_id 
           AND ta.is_deleted = false
           AND t.status IN ('todo', 'in_progress')
           AND t.is_deleted = false),
        (SELECT COUNT(DISTINCT project_id)::INT FROM project_member
         WHERE employee_id = p_employee_id AND is_deleted = false)
      FROM leaves_used lu, adjustments a;
    $$;
  `);
};

exports.down = pgm => {
  pgm.sql(`
    DROP FUNCTION IF EXISTS sp_get_employee_dashboard_stats(UUID, INT, INT);
  `);
};
