/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = (pgm) => {
  pgm.sql(`
    CREATE OR REPLACE FUNCTION sp_get_admin_leave_summary(
      p_company_id UUID,
      p_year INT,
      p_month INT DEFAULT NULL,
      p_employee_id UUID DEFAULT NULL
    )
    RETURNS TABLE (
      approved_days NUMERIC,
      employees_with_leave INT,
      pending_count INT
    )
    LANGUAGE sql AS $$
      WITH approved_scope AS (
        SELECT lr.employee_id, lr.total_days
        FROM leave_request lr
        JOIN employee e ON e.id = lr.employee_id
        WHERE e.company_id = p_company_id
          AND e.is_deleted = false
          AND lr.is_deleted = false
          AND lr.status = 'approved'
          AND EXTRACT(YEAR FROM lr.from_date) = p_year
          AND (p_month IS NULL OR EXTRACT(MONTH FROM lr.from_date) = p_month)
          AND (p_employee_id IS NULL OR lr.employee_id = p_employee_id)
      ),
      pending_scope AS (
        SELECT COUNT(*)::INT AS pending_count
        FROM leave_request lr
        JOIN employee e ON e.id = lr.employee_id
        WHERE e.company_id = p_company_id
          AND e.is_deleted = false
          AND lr.is_deleted = false
          AND lr.status = 'pending'
          AND (p_employee_id IS NULL OR lr.employee_id = p_employee_id)
      )
      SELECT
        COALESCE((SELECT SUM(total_days) FROM approved_scope), 0)::NUMERIC AS approved_days,
        COALESCE((SELECT COUNT(DISTINCT employee_id)::INT FROM approved_scope), 0) AS employees_with_leave,
        (SELECT pending_count FROM pending_scope) AS pending_count;
    $$;
  `);
};

exports.down = (pgm) => {
  pgm.sql(`
    DROP FUNCTION IF EXISTS sp_get_admin_leave_summary(UUID, INT, INT, UUID);
  `);
};
