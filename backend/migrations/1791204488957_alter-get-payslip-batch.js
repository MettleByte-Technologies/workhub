/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
    pgm.sql(`
        DROP FUNCTION IF EXISTS public.sp_get_payroll_slips_batch(uuid, integer, integer);

CREATE OR REPLACE FUNCTION public.sp_get_payroll_slips_batch(
	p_company_id uuid,
	p_year integer,
	p_month integer)
    RETURNS TABLE(employees jsonb) 
    LANGUAGE 'plpgsql'
    COST 100
    VOLATILE PARALLEL UNSAFE
    ROWS 1000

AS $BODY$
DECLARE
  v_result JSONB;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', e.id,
      'employeeId', e.employee_id,
      'firstName', e.first_name,
      'lastName', e.last_name,
      'email', u.email,
      'designation', e.designation,
      'joiningDate', e.joining_date,
      'bankAccount', e.bank_account_no,
      'ifscCode', e.ifsc_code,
      'panCard', e.pan_card,
      'grossSalary', s.gross_salary,
      'unpaidLeaveDays', s.unpaid_leave_days,
      'unpaidLeaveDeduction', s.unpaid_leave_deduction,
      'earnings', (
        SELECT jsonb_agg(
          jsonb_build_object(
            'label', earning.label,
            'rate', earning.rate,
            'amount', earning.amount,
            'isInformational', earning.is_informational
          )
        )
        FROM (
         SELECT 'Basic'::VARCHAR, s.gross_salary, s.gross_salary, false

UNION ALL

SELECT c.name,
       CASE
         WHEN c.schedule = 'every_month' OR c.release_month = p_month
         THEN esc.amount
         ELSE NULL
       END,
       CASE
         WHEN c.schedule = 'every_month' OR c.release_month = p_month
         THEN esc.amount
         ELSE NULL
       END,
       c.is_informational
FROM employee_salary_component esc
JOIN salary_component_catalog c ON c.id = esc.component_id
WHERE esc.employee_id = e.id
  AND esc.is_active = true
  AND esc.is_deleted = false
  AND c.is_active = true
  AND c.is_deleted = false
  AND c.category = 'addition'
  AND c.is_basic = false
  AND c.is_informational = false
        ) earning(label, rate, amount, is_informational)
      ),
      'deductions', (
        SELECT jsonb_agg(
          jsonb_build_object(
            'label', deduction.label,
            'amount', deduction.amount
          )
        )
        FROM (
          SELECT c.name, esc.amount
          FROM employee_salary_component esc
          JOIN salary_component_catalog c ON c.id = esc.component_id
          WHERE esc.employee_id = e.id AND esc.is_active = true AND esc.is_deleted = false
            AND c.is_active = true AND c.is_deleted = false
            AND c.category = 'deduction'
          UNION ALL
          SELECT 'Unpaid Leave Deduction', s.unpaid_leave_deduction
          WHERE s.unpaid_leave_deduction > 0
        ) deduction(label, amount)
      ),
      'netSalary', s.net_salary
    )
  ) INTO v_result
  FROM employee e
  JOIN app_user u ON u.id = e.user_id
  CROSS JOIN LATERAL fn_calculate_employee_salary(e.id, p_year, p_month) s
  WHERE e.company_id = p_company_id 
    AND e.is_deleted = false
    AND u.role = 'employee';

  RETURN QUERY SELECT v_result;
END;
$BODY$;
        `)
};

exports.down = pgm => {};
