/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
    pgm.sql(`
-- Drop previous and current signatures of sp_invite_employee
DROP PROCEDURE IF EXISTS public.sp_invite_employee(uuid, character varying, text, character varying, character varying, character varying, date, integer, character varying, character varying, jsonb, uuid);
DROP PROCEDURE IF EXISTS public.sp_invite_employee(uuid, character varying, text, character varying, character varying, character varying, date, integer, character varying, character varying, character varying, character varying, jsonb, uuid);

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
	IN p_phone_number character varying,
	IN p_ifsc_code character varying,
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
  -- Validate input parameters
  IF p_company_id IS NULL THEN
    RAISE EXCEPTION 'Company ID is required';
  END IF;

  IF p_email IS NULL OR p_email = '' THEN
    RAISE EXCEPTION 'Email is required';
  END IF;

  IF p_components IS NULL OR jsonb_array_length(p_components) = 0 THEN
    RAISE EXCEPTION 'At least one salary component is required';
  END IF;

  -- Extract Basic component amount first to verify it exists
  SELECT x.amount INTO v_basic_salary
  FROM jsonb_to_recordset(p_components) AS x(component_id UUID, amount NUMERIC)
  JOIN salary_component_catalog c ON c.id = x.component_id
  WHERE c.is_basic = true
    AND c.is_active = true
    AND c.is_deleted = false
  LIMIT 1;

  -- If no Basic component found, raise error
  IF v_basic_salary IS NULL OR v_basic_salary = 0 THEN
    RAISE EXCEPTION 'Basic salary component not found or not marked as is_basic';
  END IF;

  -- ============================================================================
  -- Handle Employee ID (p_employee_code)
  -- ============================================================================
  IF p_employee_code IS NOT NULL AND p_employee_code > 0 THEN
    -- Manual ID provided: check uniqueness
    IF EXISTS (
      SELECT 1 FROM employee 
      WHERE company_id = p_company_id AND employee_id = p_employee_code
    ) THEN
      RAISE EXCEPTION 'Employee ID % is already assigned to another employee', p_employee_code USING ERRCODE = '23505';
    END IF;

    v_final_employee_code := p_employee_code;
  ELSE
    -- Auto-generate next unique ID based on MAX existing ID
    SELECT COALESCE(MAX(employee_id), 0) + 1 INTO v_final_employee_code
    FROM employee
    WHERE company_id = p_company_id AND is_deleted = false;
  END IF;

  -- ============================================================================
  -- Create app_user (login account)
  -- ============================================================================
  INSERT INTO app_user (company_id, email, password_hash, role, status, created_by, must_change_password)
  VALUES (p_company_id, p_email, p_password_hash, 'employee', 'active', p_created_by, true)
  RETURNING id INTO p_user_id;

  -- ============================================================================
  -- Calculate Annual CTC from components
  -- ============================================================================
  SELECT COALESCE(SUM(
  (CASE WHEN c.category = 'deduction' THEN -1 ELSE 1 END) *
  (CASE 
    WHEN c.schedule = 'every_month' THEN x.amount * 12
    WHEN c.schedule = 'annual' THEN x.amount
    ELSE x.amount
  END)
), 0) INTO v_annual_ctc
  FROM jsonb_to_recordset(p_components) AS x(component_id UUID, amount NUMERIC)
  JOIN salary_component_catalog c ON c.id = x.component_id
  WHERE c.is_active = true
    AND c.is_deleted = false;

  -- ============================================================================
  -- Create employee record
  -- ============================================================================
  INSERT INTO employee (
    user_id, company_id, first_name, last_name,
    designation, joining_date, salary, created_by,
    employee_id, bank_account_no, pan_card,
    phone_number, ifsc_code
  )
  VALUES (
    p_user_id, p_company_id, p_first_name, p_last_name,
    p_designation, p_joining_date, v_annual_ctc, p_created_by,
    v_final_employee_code, p_bank_account_no, p_pan_card,
    p_phone_number, p_ifsc_code
  )
  RETURNING id INTO p_employee_id;

  -- ============================================================================
  -- Assign salary components to employee
  -- ============================================================================
  FOR v_component IN
    SELECT * FROM jsonb_to_recordset(p_components) AS x(component_id UUID, amount NUMERIC)
  LOOP
    INSERT INTO employee_salary_component (employee_id, component_id, amount, created_by)
    VALUES (p_employee_id, v_component.component_id, v_component.amount, p_created_by);
  END LOOP;

END;
$BODY$;

-- Drop previous and current signatures of sp_update_employee
DROP PROCEDURE IF EXISTS public.sp_update_employee(uuid, character varying, character varying, character varying, date, integer, character varying, character varying, jsonb, uuid);
DROP PROCEDURE IF EXISTS public.sp_update_employee(uuid, character varying, character varying, character varying, date, integer, character varying, character varying, character varying, character varying, jsonb, uuid);

CREATE OR REPLACE PROCEDURE public.sp_update_employee(
	IN p_employee_id uuid,
	IN p_first_name character varying,
	IN p_last_name character varying,
	IN p_designation character varying,
	IN p_joining_date date,
	IN p_employee_code integer,
	IN p_pan_card character varying,
	IN p_bank_account_no character varying,
	IN p_phone_number character varying,
	IN p_ifsc_code character varying,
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
          pan_card        = p_pan_card,
          phone_number    = p_phone_number,
          ifsc_code       = p_ifsc_code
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
    `);
};

exports.down = pgm => {};
