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
  // 1. Alter payroll_slip table: drop old fields, add new file_id reference
  pgm.dropColumns('payroll_slip', ['file_path', 'file_size']);
  
  pgm.addColumns('payroll_slip', {
    file_id: { type: 'uuid', references: 'telegram_file(id)', onDelete: 'RESTRICT' }
  });

  // 2. Update sp_save_payroll_slip to use file_id
  pgm.sql(`
    DROP PROCEDURE IF EXISTS public.sp_save_payroll_slip(uuid, integer, integer, character varying, integer, uuid);
    
    CREATE OR REPLACE PROCEDURE public.sp_save_payroll_slip(
      IN p_employee_id uuid, 
      IN p_year integer, 
      IN p_month integer, 
      IN p_file_id uuid, 
      IN p_created_by uuid
    )
    LANGUAGE plpgsql
    AS $procedure$
    BEGIN
      INSERT INTO payroll_slip (employee_id, year, month, file_id, created_by)
      VALUES (p_employee_id, p_year, p_month, p_file_id, p_created_by);
    END;
    $procedure$;
  `);

  // 3. Update sp_get_payroll_slip to return file_id
  pgm.sql(`
    DROP FUNCTION IF EXISTS public.sp_get_payroll_slip(uuid, integer, integer);

    CREATE OR REPLACE FUNCTION public.sp_get_payroll_slip(p_employee_id uuid, p_year integer, p_month integer)
    RETURNS TABLE(id uuid, file_id uuid)
    LANGUAGE sql
    AS $function$
      SELECT id, file_id
      FROM payroll_slip
      WHERE employee_id = p_employee_id AND year = p_year AND month = p_month AND is_deleted = false
      LIMIT 1;
    $function$;
  `);

  // 4. Update sp_get_employee_payroll_slips to return file_id
  pgm.sql(`
    DROP FUNCTION IF EXISTS public.sp_get_employee_payroll_slips(uuid, integer, integer);

    CREATE OR REPLACE FUNCTION public.sp_get_employee_payroll_slips(p_employee_id uuid, p_limit integer DEFAULT 12, p_offset integer DEFAULT 0)
    RETURNS TABLE(id uuid, year integer, month integer, generated_at timestamp with time zone, file_id uuid)
    LANGUAGE sql
    AS $function$
      SELECT id, year, month, generated_at, file_id
      FROM payroll_slip
      WHERE employee_id = p_employee_id AND is_deleted = false
      ORDER BY year DESC, month DESC
      LIMIT p_limit OFFSET p_offset;
    $function$;
  `);
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
exports.down = (pgm) => {
  // Revert sp_get_employee_payroll_slips
  pgm.sql(`
    DROP FUNCTION IF EXISTS public.sp_get_employee_payroll_slips(uuid, integer, integer);

    CREATE OR REPLACE FUNCTION public.sp_get_employee_payroll_slips(p_employee_id uuid, p_limit integer DEFAULT 12, p_offset integer DEFAULT 0)
    RETURNS TABLE(id uuid, year integer, month integer, generated_at timestamp with time zone, file_path character varying)
    LANGUAGE sql
    AS $function$
      SELECT id, year, month, generated_at, ''::character varying as file_path
      FROM payroll_slip
      WHERE employee_id = p_employee_id AND is_deleted = false
      ORDER BY year DESC, month DESC
      LIMIT p_limit OFFSET p_offset;
    $function$;
  `);

  // Revert sp_get_payroll_slip
  pgm.sql(`
    DROP FUNCTION IF EXISTS public.sp_get_payroll_slip(uuid, integer, integer);

    CREATE OR REPLACE FUNCTION public.sp_get_payroll_slip(p_employee_id uuid, p_year integer, p_month integer)
    RETURNS TABLE(id uuid, file_path character varying)
    LANGUAGE sql
    AS $function$
      SELECT id, ''::character varying as file_path
      FROM payroll_slip
      WHERE employee_id = p_employee_id AND year = p_year AND month = p_month AND is_deleted = false
      LIMIT 1;
    $function$;
  `);

  // Revert sp_save_payroll_slip
  pgm.sql(`
    DROP PROCEDURE IF EXISTS public.sp_save_payroll_slip(uuid, integer, integer, uuid, uuid);
    
    CREATE OR REPLACE PROCEDURE public.sp_save_payroll_slip(
      IN p_employee_id uuid, 
      IN p_year integer, 
      IN p_month integer, 
      IN p_file_path character varying, 
      IN p_file_size integer, 
      IN p_created_by uuid
    )
    LANGUAGE plpgsql
    AS $procedure$
    BEGIN
      INSERT INTO payroll_slip (employee_id, year, month, file_path, file_size, created_by)
      VALUES (p_employee_id, p_year, p_month, p_file_path, p_file_size, p_created_by);
    END;
    $procedure$;
  `);

  // Revert payroll_slip columns
  pgm.dropColumns('payroll_slip', ['file_id']);
  
  pgm.addColumns('payroll_slip', {
    file_path: { type: 'varchar(255)', notNull: false, default: '' },
    file_size: { type: 'integer', notNull: false }
  });
};
