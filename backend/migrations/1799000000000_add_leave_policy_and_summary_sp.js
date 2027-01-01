/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = (pgm) => {
  pgm.sql(`
    ALTER TABLE company
    ADD COLUMN IF NOT EXISTS annual_paid_leave_days NUMERIC(5,2) NOT NULL DEFAULT 12;
  `);

  pgm.sql(`
    CREATE OR REPLACE FUNCTION sp_get_employee_leave_summary(
      p_employee_id UUID,
      p_company_id UUID,
      p_year INT,
      p_current_year INT,
      p_current_month INT
    )
    RETURNS TABLE (
      base_allowance NUMERIC,
      adjustment_days NUMERIC,
      total_allowance NUMERIC,
      used_days NUMERIC,
      remaining_days NUMERIC,
      current_month_days NUMERIC,
      pending_count INT
    )
    LANGUAGE sql AS $$
      WITH policy AS (
        SELECT COALESCE(annual_paid_leave_days, 12)::NUMERIC AS base_allowance
        FROM company
        WHERE id = p_company_id
      ),
      used_year AS (
        SELECT COALESCE(SUM(total_days), 0)::NUMERIC AS used_days
        FROM leave_request
        WHERE employee_id = p_employee_id
          AND status = 'approved'
          AND is_deleted = false
          AND EXTRACT(YEAR FROM from_date) = p_year
      ),
      adjustments_year AS (
        SELECT COALESCE(SUM(adjustment_days), 0)::NUMERIC AS adjustment_days
        FROM leave_adjustment
        WHERE employee_id = p_employee_id
          AND year = p_year
          AND is_deleted = false
      ),
      used_current_month AS (
        SELECT COALESCE(SUM(total_days), 0)::NUMERIC AS current_month_days
        FROM leave_request
        WHERE employee_id = p_employee_id
          AND status = 'approved'
          AND is_deleted = false
          AND EXTRACT(YEAR FROM from_date) = p_current_year
          AND EXTRACT(MONTH FROM from_date) = p_current_month
      ),
      pending AS (
        SELECT COUNT(*)::INT AS pending_count
        FROM leave_request
        WHERE employee_id = p_employee_id
          AND status = 'pending'
          AND is_deleted = false
      )
      SELECT
        p.base_allowance,
        a.adjustment_days,
        (p.base_allowance + a.adjustment_days) AS total_allowance,
        u.used_days,
        GREATEST(0, (p.base_allowance + a.adjustment_days) - u.used_days) AS remaining_days,
        cm.current_month_days,
        pd.pending_count
      FROM policy p, used_year u, adjustments_year a, used_current_month cm, pending pd;
    $$;
  `);

  pgm.sql(`
    CREATE OR REPLACE PROCEDURE sp_update_company_leave_policy(
      p_company_id UUID,
      p_annual_paid_leave_days NUMERIC
    )
    LANGUAGE plpgsql AS $$
    BEGIN
      UPDATE company
      SET annual_paid_leave_days = p_annual_paid_leave_days
      WHERE id = p_company_id;
    END;
    $$;
  `);
};

exports.down = (pgm) => {
  pgm.sql(`
    DROP PROCEDURE IF EXISTS sp_update_company_leave_policy(UUID, NUMERIC);
    DROP FUNCTION IF EXISTS sp_get_employee_leave_summary(UUID, UUID, INT, INT, INT);
    ALTER TABLE company DROP COLUMN IF EXISTS annual_paid_leave_days;
  `);
};
