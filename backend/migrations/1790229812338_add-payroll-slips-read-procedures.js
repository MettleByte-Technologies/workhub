/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
exports.shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
exports.up = (pgm) => {
  // 1. sp_get_payroll_slips
  pgm.sql(`
    CREATE OR REPLACE FUNCTION public.sp_get_payroll_slips(
      p_company_id uuid,
      p_user_id uuid,
      p_role varchar,
      p_month integer DEFAULT NULL,
      p_year integer DEFAULT NULL,
      p_employee_id uuid DEFAULT NULL,
      p_limit integer DEFAULT 10,
      p_offset integer DEFAULT 0
    )
    RETURNS TABLE(
      id uuid,
      employee_id uuid,
      first_name character varying,
      last_name character varying,
      year integer,
      month integer,
      generated_at timestamp with time zone,
      total_count bigint
    )
    LANGUAGE plpgsql
    AS $function$
    BEGIN
      -- If the user is an employee, override p_employee_id to their own employee ID
      IF p_role = 'employee' THEN
        SELECT e.id INTO p_employee_id 
        FROM employee e 
        WHERE e.user_id = p_user_id AND e.company_id = p_company_id AND e.is_deleted = false 
        LIMIT 1;
        
        -- If they have no employee record, return empty
        IF p_employee_id IS NULL THEN
          RETURN;
        END IF;
      END IF;

      RETURN QUERY
      WITH filtered AS (
        SELECT 
          ps.id,
          ps.employee_id,
          e.first_name,
          e.last_name,
          ps.year,
          ps.month,
          ps.generated_at
        FROM payroll_slip ps
        JOIN employee e ON ps.employee_id = e.id
        WHERE e.company_id = p_company_id
          AND ps.is_deleted = false
          AND e.is_deleted = false
          AND (p_month IS NULL OR ps.month = p_month)
          AND (p_year IS NULL OR ps.year = p_year)
          AND (p_employee_id IS NULL OR ps.employee_id = p_employee_id)
      )
      SELECT 
        f.id,
        f.employee_id,
        f.first_name,
        f.last_name,
        f.year,
        f.month,
        f.generated_at,
        (SELECT COUNT(*) FROM filtered) AS total_count
      FROM filtered f
      ORDER BY f.year DESC, f.month DESC, f.first_name ASC, f.last_name ASC
      LIMIT p_limit
      OFFSET p_offset;
    END;
    $function$;
  `);

  // 2. sp_get_payroll_slip_by_id
  pgm.sql(`
    CREATE OR REPLACE FUNCTION public.sp_get_payroll_slip_by_id(
      p_payroll_slip_id uuid
    )
    RETURNS TABLE(
      id uuid,
      employee_id uuid,
      company_id uuid,
      user_id uuid,
      year integer,
      month integer,
      file_id uuid,
      telegram_file_id character varying,
      iv character varying,
      auth_tag character varying
    )
    LANGUAGE plpgsql
    AS $function$
    BEGIN
      RETURN QUERY
      SELECT 
        ps.id,
        ps.employee_id,
        e.company_id,
        e.user_id,
        ps.year,
        ps.month,
        ps.file_id,
        tf.telegram_file_id,
        tf.iv,
        tf.auth_tag
      FROM payroll_slip ps
      JOIN employee e ON ps.employee_id = e.id
      JOIN telegram_file tf ON ps.file_id = tf.id
      WHERE ps.id = p_payroll_slip_id
        AND ps.is_deleted = false;
    END;
    $function$;
  `);
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
exports.down = (pgm) => {
  pgm.sql('DROP FUNCTION IF EXISTS public.sp_get_payroll_slips(uuid, uuid, varchar, integer, integer, uuid, integer, integer);');
  pgm.sql('DROP FUNCTION IF EXISTS public.sp_get_payroll_slip_by_id(uuid);');
};
