/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
    pgm.sql(`DROP PROCEDURE IF EXISTS public.sp_update_employee(uuid, character varying, character varying, character varying, date, integer, character varying, character varying, jsonb, uuid);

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
  (CASE WHEN c.category = 'deduction' THEN -1 ELSE 1 END) *
  (CASE 
    WHEN c.schedule = 'every_month' THEN x.amount * 12
    WHEN c.schedule = 'annual' THEN x.amount
    ELSE x.amount
  END)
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
    
$BODY$;`)
};

exports.down = pgm => {};
