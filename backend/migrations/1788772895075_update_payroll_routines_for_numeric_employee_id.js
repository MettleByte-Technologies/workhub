/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
  // 1. Update sp_get_payroll_slips_batch to include 'id' (UUID) and 'employeeId' (numeric INTEGER employee_id)
  pgm.sql(`
    CREATE OR REPLACE FUNCTION public.sp_get_payroll_slips_batch(p_company_id uuid, p_year integer, p_month integer)
     RETURNS TABLE(employees jsonb)
     LANGUAGE plpgsql
    AS $function$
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
              SELECT c.name, esc.amount,
                     CASE WHEN c.schedule = 'every_month' OR c.release_month = p_month 
                          THEN esc.amount ELSE NULL END,
                     c.is_informational
              FROM employee_salary_component esc
              JOIN salary_component_catalog c ON c.id = esc.component_id
              WHERE esc.employee_id = e.id AND esc.is_active = true AND esc.is_deleted = false
                AND c.is_active = true AND c.is_deleted = false
                AND c.category = 'addition'
                AND c.is_basic = false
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
    $function$;
  `);

  // 2. Update sp_get_company_payroll to return employee_code integer as well
  pgm.sql(`
    DROP FUNCTION IF EXISTS public.sp_get_company_payroll(uuid, integer, integer);

    CREATE OR REPLACE FUNCTION public.sp_get_company_payroll(p_company_id uuid, p_year integer, p_month integer)
     RETURNS TABLE(
       employee_id uuid,
       employee_code integer,
       first_name character varying,
       last_name character varying,
       email character varying,
       phone character varying,
       bank_account_no character varying,
       ifsc_code character varying,
       bank_customer_ref_no character varying,
       gross_salary numeric,
       total_additions numeric,
       total_deductions numeric,
       unpaid_leave_days numeric,
       unpaid_leave_deduction numeric,
       net_salary numeric
     )
     LANGUAGE plpgsql
    AS $function$
    BEGIN
      RETURN QUERY
      SELECT e.id, e.employee_id, e.first_name, e.last_name, u.email, e.phone_number, e.bank_account_no, e.ifsc_code,
             e.bank_customer_ref_no,
             s.gross_salary, s.total_additions, s.total_deductions,
             s.unpaid_leave_days, s.unpaid_leave_deduction, s.net_salary
      FROM employee e
      JOIN app_user u ON u.id = e.user_id
      CROSS JOIN LATERAL fn_calculate_employee_salary(e.id, p_year, p_month) s
      WHERE e.company_id = p_company_id 
        AND e.is_deleted = false
        AND u.role = 'employee';
    END;
    $function$;
  `);
};

exports.down = pgm => {
  pgm.sql(`
    DROP FUNCTION IF EXISTS public.sp_get_company_payroll(uuid, integer, integer);

    CREATE OR REPLACE FUNCTION public.sp_get_company_payroll(p_company_id uuid, p_year integer, p_month integer)
     RETURNS TABLE(employee_id uuid, first_name character varying, last_name character varying, email character varying, phone character varying, bank_account_no character varying, ifsc_code character varying, bank_customer_ref_no character varying, gross_salary numeric, total_additions numeric, total_deductions numeric, unpaid_leave_days numeric, unpaid_leave_deduction numeric, net_salary numeric)
     LANGUAGE plpgsql
    AS $function$
    BEGIN
      RETURN QUERY
      SELECT e.id, e.first_name, e.last_name, u.email, e.phone_number, e.bank_account_no, e.ifsc_code,
             e.bank_customer_ref_no,
             s.gross_salary, s.total_additions, s.total_deductions,
             s.unpaid_leave_days, s.unpaid_leave_deduction, s.net_salary
      FROM employee e
      JOIN app_user u ON u.id = e.user_id
      CROSS JOIN LATERAL fn_calculate_employee_salary(e.id, p_year, p_month) s
      WHERE e.company_id = p_company_id 
        AND e.is_deleted = false
        AND u.role = 'employee';
    END;
    $function$;

    CREATE OR REPLACE FUNCTION public.sp_get_payroll_slips_batch(p_company_id uuid, p_year integer, p_month integer)
     RETURNS TABLE(employees jsonb)
     LANGUAGE plpgsql
    AS $function$
    DECLARE
      v_result JSONB;
    BEGIN
      SELECT jsonb_agg(
        jsonb_build_object(
          'employeeId', e.id,
          'firstName', e.first_name,
          'lastName', e.last_name,
          'email', u.email,
          'designation', e.designation,
          'joiningDate', e.joining_date,
          'bankAccount', e.bank_account_no,
          'ifscCode', e.ifsc_code,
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
              SELECT c.name, esc.amount,
                     CASE WHEN c.schedule = 'every_month' OR c.release_month = p_month 
                          THEN esc.amount ELSE NULL END,
                     c.is_informational
              FROM employee_salary_component esc
              JOIN salary_component_catalog c ON c.id = esc.component_id
              WHERE esc.employee_id = e.id AND esc.is_active = true AND esc.is_deleted = false
                AND c.is_active = true AND c.is_deleted = false
                AND c.category = 'addition'
                AND c.is_basic = false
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
    $function$;
  `);
};
