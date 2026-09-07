/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
  // 1. Alter employee.employee_id to INTEGER
  pgm.sql(`
    ALTER TABLE "employee"
      ALTER COLUMN "employee_id" TYPE integer USING (
        CASE
          WHEN "employee_id" ~ '^\\d+$' THEN "employee_id"::integer
          ELSE NULL
        END
      );
  `);

  // 2. Add last_employee_id column to company table if not exists
  pgm.addColumns('company', {
    last_employee_id: {
      type: 'integer',
      notNull: true,
      default: 0
    }
  }, { ifNotExists: true });

  // 3. Initialize last_employee_id from existing employee records per company
  pgm.sql(`
    UPDATE company c
    SET last_employee_id = COALESCE((
      SELECT MAX(employee_id)
      FROM employee
      WHERE company_id = c.id
    ), 0);
  `);

  // 4. Create partial unique index on (company_id, employee_id) where employee_id is not null
  pgm.sql(`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_employee_company_employee_id
    ON employee (company_id, employee_id)
    WHERE employee_id IS NOT NULL;
  `);

  // 5. Update sp_get_employees_by_company function
  pgm.sql(`
    DROP FUNCTION IF EXISTS public.sp_get_employees_by_company(uuid, user_status, character varying, character varying, character varying, integer, integer);

    CREATE OR REPLACE FUNCTION public.sp_get_employees_by_company(
      p_company_id uuid,
      p_status user_status DEFAULT NULL::user_status,
      p_search character varying DEFAULT NULL::character varying,
      p_sort_by character varying DEFAULT 'created_at'::character varying,
      p_sort_order character varying DEFAULT 'desc'::character varying,
      p_limit integer DEFAULT 20,
      p_offset integer DEFAULT 0)
    RETURNS TABLE(
      id uuid,
      user_id uuid,
      first_name character varying,
      last_name character varying,
      email character varying,
      photo_url character varying,
      designation character varying,
      joining_date date,
      salary numeric,
      status user_status,
      onboarding_completed boolean,
      employee_id integer,
      bank_account_no character varying,
      pan_card character varying,
      total_count bigint
    )
    LANGUAGE 'sql'
    COST 100
    VOLATILE PARALLEL UNSAFE
    ROWS 1000
    AS $BODY$
      SELECT
        e.id, e.user_id, e.first_name, e.last_name, u.email, e.photo_url,
        e.designation, e.joining_date, e.salary, u.status,
        e.onboarding_completed, e.employee_id, e.bank_account_no, e.pan_card,
        COUNT(*) OVER() AS total_count
      FROM employee e
      JOIN app_user u ON u.id = e.user_id
      WHERE e.company_id = p_company_id
        AND e.is_deleted = false
        AND u.role = 'employee'
        AND (p_status IS NULL OR u.status = p_status)
        AND (p_search IS NULL OR 
             e.first_name ILIKE '%' || p_search || '%' OR 
             e.last_name ILIKE '%' || p_search || '%' OR 
             u.email ILIKE '%' || p_search || '%' OR
             CAST(e.employee_id AS TEXT) ILIKE '%' || p_search || '%')
      ORDER BY
        -- Integer sorts (employee_id)
        CASE WHEN p_sort_order = 'asc' THEN
          CASE WHEN p_sort_by = 'employeeId' OR p_sort_by = 'employee_id' THEN e.employee_id END
        END ASC NULLS LAST,
        CASE WHEN p_sort_order = 'desc' THEN
          CASE WHEN p_sort_by = 'employeeId' OR p_sort_by = 'employee_id' THEN e.employee_id END
        END DESC NULLS LAST,
        -- Text sorts (first_name, email, designation)
        CASE WHEN p_sort_order = 'asc' THEN
          CASE 
            WHEN p_sort_by = 'first_name' OR p_sort_by = 'firstName' THEN e.first_name
            WHEN p_sort_by = 'email' THEN u.email
            WHEN p_sort_by = 'designation' THEN e.designation
          END
        END ASC,
        CASE WHEN p_sort_order = 'desc' THEN
          CASE 
            WHEN p_sort_by = 'first_name' OR p_sort_by = 'firstName' THEN e.first_name
            WHEN p_sort_by = 'email' THEN u.email
            WHEN p_sort_by = 'designation' THEN e.designation
          END
        END DESC,
        -- Date sorts (joining_date)
        CASE WHEN p_sort_order = 'asc' THEN
          CASE WHEN p_sort_by = 'joining_date' OR p_sort_by = 'joiningDate' THEN e.joining_date END
        END ASC,
        CASE WHEN p_sort_order = 'desc' THEN
          CASE WHEN p_sort_by = 'joining_date' OR p_sort_by = 'joiningDate' THEN e.joining_date END
        END DESC,
        -- Numeric sorts (salary)
        CASE WHEN p_sort_order = 'asc' THEN
          CASE WHEN p_sort_by = 'salary' THEN e.salary END
        END ASC,
        CASE WHEN p_sort_order = 'desc' THEN
          CASE WHEN p_sort_by = 'salary' THEN e.salary END
        END DESC,
        -- Enum/text sorts (status)
        CASE WHEN p_sort_order = 'asc' THEN
          CASE WHEN p_sort_by = 'status' THEN u.status::text END
        END ASC,
        CASE WHEN p_sort_order = 'desc' THEN
          CASE WHEN p_sort_by = 'status' THEN u.status::text END
        END DESC,
        -- Default fallback
        CASE WHEN p_sort_by IS NULL OR p_sort_by = '' OR p_sort_by = 'created_at' THEN e.created_at END DESC
      LIMIT p_limit OFFSET p_offset;
    $BODY$;

    ALTER FUNCTION public.sp_get_employees_by_company(uuid, user_status, character varying, character varying, character varying, integer, integer)
        OWNER TO postgres;
  `);

  // 6. Update sp_invite_employee procedure
  pgm.sql(`
    DROP PROCEDURE IF EXISTS public.sp_invite_employee(uuid, character varying, text, character varying, character varying, character varying, date, character varying, character varying, character varying, jsonb, uuid);
    DROP PROCEDURE IF EXISTS public.sp_invite_employee(uuid, character varying, text, character varying, character varying, character varying, date, integer, character varying, character varying, jsonb, uuid);

    CREATE OR REPLACE PROCEDURE public.sp_invite_employee(
      IN p_company_id uuid,
      IN p_email character varying,
      IN p_password_hash text,
      IN p_first_name character varying,
      IN p_last_name character varying,
      IN p_designation character varying,
      IN p_joining_date date,
      IN p_employee_code integer,
      IN p_pan_card character varying,
      IN p_bank_account_no character varying,	
      IN p_components jsonb,
      IN p_created_by uuid,
      OUT p_user_id uuid,
      OUT p_employee_id uuid)
    LANGUAGE 'plpgsql'
    AS $BODY$
    DECLARE
      v_component RECORD;
      v_annual_ctc NUMERIC := 0;
      v_basic_salary NUMERIC := 0;
      v_final_employee_code INTEGER;
    BEGIN
      -- Handle Employee ID (p_employee_code)
      IF p_employee_code IS NOT NULL AND p_employee_code > 0 THEN
        -- Check uniqueness across all employees in this company (active & soft-deleted)
        IF EXISTS (
          SELECT 1 FROM employee 
          WHERE company_id = p_company_id AND employee_id = p_employee_code
        ) THEN
          RAISE EXCEPTION 'Employee ID % is already assigned to another employee', p_employee_code USING ERRCODE = '23505';
        END IF;

        -- Advance company sequence if manual ID is >= counter
        UPDATE company
        SET last_employee_id = GREATEST(COALESCE(last_employee_id, 0), p_employee_code)
        WHERE id = p_company_id;

        v_final_employee_code := p_employee_code;
      ELSE
        -- Auto-generate next unique integer ID
        LOOP
          UPDATE company
          SET last_employee_id = COALESCE(last_employee_id, 0) + 1
          WHERE id = p_company_id
          RETURNING last_employee_id INTO v_final_employee_code;

          -- Ensure it hasn't been taken by any manual ID
          EXIT WHEN NOT EXISTS (
            SELECT 1 FROM employee 
            WHERE company_id = p_company_id AND employee_id = v_final_employee_code
          );
        END LOOP;
      END IF;

      INSERT INTO app_user (company_id, email, password_hash, role, status, created_by)
      VALUES (p_company_id, p_email, p_password_hash, 'employee', 'active', p_created_by)
      RETURNING id INTO p_user_id;

      -- Calculate Annual CTC from components (every_month amount * 12 + annual amount)
      SELECT COALESCE(SUM(
        CASE 
          WHEN c.schedule = 'every_month' THEN x.amount * 12
          WHEN c.schedule = 'annual' THEN x.amount
          ELSE x.amount
        END
      ), 0) INTO v_annual_ctc
      FROM jsonb_to_recordset(p_components) AS x(component_id UUID, amount NUMERIC)
      JOIN salary_component_catalog c ON c.id = x.component_id;

      -- Extract Basic component amount to verify it exists
      SELECT x.amount INTO v_basic_salary
      FROM jsonb_to_recordset(p_components) AS x(component_id UUID, amount NUMERIC)
      JOIN salary_component_catalog c ON c.id = x.component_id
      WHERE c.is_basic = true
      LIMIT 1;

      -- If no Basic component found, raise error
      IF v_basic_salary IS NULL OR v_basic_salary = 0 THEN
        RAISE EXCEPTION 'Basic salary component not found or not marked as is_basic';
      END IF;

      INSERT INTO employee (
        user_id, company_id, first_name, last_name,
        designation, joining_date, salary, created_by,
        employee_id, bank_account_no, pan_card
      )
      VALUES (
        p_user_id, p_company_id, p_first_name, p_last_name,
        p_designation, p_joining_date, v_annual_ctc, p_created_by,
        v_final_employee_code, p_bank_account_no, p_pan_card
      )
      RETURNING id INTO p_employee_id;

      IF p_components IS NOT NULL THEN
        FOR v_component IN
          SELECT * FROM jsonb_to_recordset(p_components) AS x(component_id UUID, amount NUMERIC)
        LOOP
          INSERT INTO employee_salary_component (employee_id, component_id, amount, created_by)
          VALUES (p_employee_id, v_component.component_id, v_component.amount, p_created_by);
        END LOOP;
      END IF;
    END;
    $BODY$;

    ALTER PROCEDURE public.sp_invite_employee(uuid, character varying, text, character varying, character varying, character varying, date, integer, character varying, character varying, jsonb, uuid)
        OWNER TO postgres;
  `);

  // 7. Update sp_update_employee procedure
  pgm.sql(`
    DROP PROCEDURE IF EXISTS public.sp_update_employee(uuid, character varying, character varying, character varying, date, character varying, character varying, character varying, jsonb, uuid);
    DROP PROCEDURE IF EXISTS public.sp_update_employee(uuid, character varying, character varying, character varying, date, integer, character varying, character varying, jsonb, uuid);

    CREATE OR REPLACE PROCEDURE public.sp_update_employee(
      IN p_employee_id uuid,
      IN p_first_name character varying,
      IN p_last_name character varying,
      IN p_designation character varying,
      IN p_joining_date date,
      IN p_employee_code integer,
      IN p_pan_card character varying,
      IN p_bank_account_no character varying,
      IN p_components jsonb,
      IN p_modified_by uuid)
    LANGUAGE 'plpgsql'
    AS $BODY$
    DECLARE
      v_component RECORD;
      v_annual_ctc NUMERIC := 0;
      v_basic_salary NUMERIC := 0;
      v_company_id UUID;
    BEGIN
      -- Retrieve employee company_id
      SELECT company_id INTO v_company_id
      FROM employee
      WHERE id = p_employee_id AND is_deleted = false;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Employee not found or already deleted';
      END IF;

      -- If an employee code is provided, check uniqueness and sync sequence
      IF p_employee_code IS NOT NULL AND p_employee_code > 0 THEN
        -- Check if assigned to any other employee in the same company
        IF EXISTS (
          SELECT 1 FROM employee
          WHERE company_id = v_company_id
            AND employee_id = p_employee_code
            AND id <> p_employee_id
        ) THEN
          RAISE EXCEPTION 'Employee ID % is already assigned to another employee', p_employee_code USING ERRCODE = '23505';
        END IF;

        -- Advance company sequence if manual ID is >= counter
        UPDATE company
        SET last_employee_id = GREATEST(COALESCE(last_employee_id, 0), p_employee_code)
        WHERE id = v_company_id;
      END IF;

      -- Calculate Annual CTC from components (every_month amount * 12 + annual amount)
      SELECT COALESCE(SUM(
        CASE 
          WHEN c.schedule = 'every_month' THEN x.amount * 12
          WHEN c.schedule = 'annual' THEN x.amount
          ELSE x.amount
        END
      ), 0) INTO v_annual_ctc
      FROM jsonb_to_recordset(p_components) AS x(component_id UUID, amount NUMERIC)
      JOIN salary_component_catalog c ON c.id = x.component_id;

      -- Verify basic salary component exists
      SELECT x.amount INTO v_basic_salary
      FROM jsonb_to_recordset(p_components) AS x(component_id UUID, amount NUMERIC)
      JOIN salary_component_catalog c ON c.id = x.component_id
      WHERE c.is_basic = true
      LIMIT 1;

      IF v_basic_salary IS NULL OR v_basic_salary = 0 THEN
        RAISE EXCEPTION 'Basic salary component not found or not marked as is_basic';
      END IF;

      UPDATE employee
      SET first_name      = p_first_name,
          last_name       = p_last_name,
          designation     = p_designation,
          joining_date    = p_joining_date,
          salary          = v_annual_ctc,
          modified_at     = now(),
          modified_by     = p_modified_by,
          bank_account_no = p_bank_account_no,
          employee_id     = COALESCE(p_employee_code, employee_id),
          pan_card        = p_pan_card
      WHERE id = p_employee_id AND is_deleted = false;

      -- Deactivate all current components, then re-apply whatever the frontend sent
      UPDATE employee_salary_component
      SET is_active = false, modified_at = now(), modified_by = p_modified_by
      WHERE employee_id = p_employee_id AND is_active = true;

      IF p_components IS NOT NULL THEN
        FOR v_component IN
          SELECT * FROM jsonb_to_recordset(p_components) AS x(component_id UUID, amount NUMERIC)
        LOOP
          INSERT INTO employee_salary_component (employee_id, component_id, amount, created_by)
          VALUES (p_employee_id, v_component.component_id, v_component.amount, p_modified_by)
          ON CONFLICT (employee_id, component_id)
          DO UPDATE SET amount = v_component.amount, is_active = true,
                         modified_at = now(), modified_by = p_modified_by;
        END LOOP;
      END IF;
    END;
    $BODY$;

    ALTER PROCEDURE public.sp_update_employee(uuid, character varying, character varying, character varying, date, integer, character varying, character varying, jsonb, uuid)
        OWNER TO postgres;
  `);
};

exports.down = pgm => {
  pgm.sql(`
    DROP INDEX IF EXISTS uq_employee_company_employee_id;
  `);

  pgm.dropColumns('company', ['last_employee_id'], { ifExists: true });

  pgm.sql(`
    ALTER TABLE "employee"
      ALTER COLUMN "employee_id" TYPE varchar(255) USING "employee_id"::varchar;
  `);
};
