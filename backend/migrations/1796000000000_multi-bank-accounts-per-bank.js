/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = (pgm) => {
  pgm.sql(`
    -- 1. Extend company_bank_config to support multiple accounts per bank
    ALTER TABLE public.company_bank_config
      DROP CONSTRAINT IF EXISTS company_bank_config_company_id_key;

    ALTER TABLE public.company_bank_config
      ADD COLUMN IF NOT EXISTS label character varying(100) NOT NULL DEFAULT 'Primary Account',
      ADD COLUMN IF NOT EXISTS bank character varying(20) NOT NULL DEFAULT 'ICICI',
      ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false;

    ALTER TABLE public.company_bank_config
      DROP CONSTRAINT IF EXISTS company_bank_config_bank_check;

    ALTER TABLE public.company_bank_config
      ADD CONSTRAINT company_bank_config_bank_check CHECK (bank IN ('ICICI', 'IndusInd'));

    -- Backfill existing active records into default ICICI 'Primary Account'
    UPDATE public.company_bank_config
    SET label = COALESCE(NULLIF(TRIM(label), ''), 'Primary Account'),
        bank = 'ICICI',
        is_default = true
    WHERE is_deleted = false;

    -- Enforce at most one active default per (company_id, bank)
    CREATE UNIQUE INDEX IF NOT EXISTS uq_company_bank_config_default_per_bank
      ON public.company_bank_config (company_id, bank)
      WHERE is_default = true AND is_deleted = false;

    -- Prevent duplicate active account numbers within the same company and bank
    CREATE UNIQUE INDEX IF NOT EXISTS uq_company_bank_config_company_bank_acc
      ON public.company_bank_config (company_id, bank, debit_account_number)
      WHERE is_deleted = false;

    -- 2. Stored Functions & Procedures for company_bank_config

    DROP FUNCTION IF EXISTS public.sp_get_company_bank_configs(uuid, character varying);
    CREATE OR REPLACE FUNCTION public.sp_get_company_bank_configs(
      p_company_id uuid,
      p_bank character varying DEFAULT NULL
    )
    RETURNS TABLE(
      id uuid,
      label character varying,
      bank character varying,
      debit_account_number character varying,
      transaction_type character varying,
      beneficiary_code character varying,
      is_default boolean,
      created_at timestamp with time zone,
      modified_at timestamp with time zone
    )
    LANGUAGE sql
    AS $BODY$
      SELECT
        id,
        label,
        bank,
        debit_account_number,
        transaction_type,
        beneficiary_code,
        is_default,
        created_at,
        modified_at
      FROM public.company_bank_config
      WHERE company_id = p_company_id
        AND is_deleted = false
        AND (p_bank IS NULL OR bank = p_bank)
      ORDER BY bank ASC, is_default DESC, created_at ASC;
    $BODY$;

    DROP FUNCTION IF EXISTS public.sp_get_company_bank_config_by_id(uuid, uuid);
    CREATE OR REPLACE FUNCTION public.sp_get_company_bank_config_by_id(
      p_id uuid,
      p_company_id uuid
    )
    RETURNS TABLE(
      id uuid,
      label character varying,
      bank character varying,
      debit_account_number character varying,
      transaction_type character varying,
      beneficiary_code character varying,
      is_default boolean,
      created_at timestamp with time zone,
      modified_at timestamp with time zone
    )
    LANGUAGE sql
    AS $BODY$
      SELECT
        id,
        label,
        bank,
        debit_account_number,
        transaction_type,
        beneficiary_code,
        is_default,
        created_at,
        modified_at
      FROM public.company_bank_config
      WHERE id = p_id
        AND company_id = p_company_id
        AND is_deleted = false
      LIMIT 1;
    $BODY$;

    DROP FUNCTION IF EXISTS public.sp_get_company_bank_config(uuid);
    CREATE OR REPLACE FUNCTION public.sp_get_company_bank_config(p_company_id uuid)
    RETURNS TABLE(
      id uuid,
      label character varying,
      bank character varying,
      debit_account_number character varying,
      transaction_type character varying,
      beneficiary_code character varying,
      is_default boolean
    )
    LANGUAGE sql
    AS $BODY$
      SELECT
        id,
        label,
        bank,
        debit_account_number,
        transaction_type,
        beneficiary_code,
        is_default
      FROM public.company_bank_config
      WHERE company_id = p_company_id
        AND is_deleted = false
      ORDER BY (CASE WHEN bank = 'ICICI' THEN 0 ELSE 1 END) ASC, is_default DESC, created_at ASC
      LIMIT 1;
    $BODY$;

    DROP PROCEDURE IF EXISTS public.sp_create_company_bank_config(uuid, character varying, character varying, character varying, character varying, character varying, boolean, uuid, uuid);
    CREATE OR REPLACE PROCEDURE public.sp_create_company_bank_config(
      IN p_company_id uuid,
      IN p_label character varying,
      IN p_bank character varying,
      IN p_debit_account_number character varying,
      IN p_transaction_type character varying,
      IN p_beneficiary_code character varying,
      IN p_is_default boolean,
      IN p_user_id uuid,
      OUT p_id uuid
    )
    LANGUAGE plpgsql
    AS $BODY$
    DECLARE
      v_has_existing boolean;
      v_final_default boolean;
    BEGIN
      SELECT EXISTS (
        SELECT 1
        FROM public.company_bank_config
        WHERE company_id = p_company_id
          AND bank = p_bank
          AND is_deleted = false
      ) INTO v_has_existing;

      v_final_default := CASE
        WHEN NOT v_has_existing THEN true
        ELSE COALESCE(p_is_default, false)
      END;

      IF v_final_default THEN
        UPDATE public.company_bank_config
        SET is_default = false,
            modified_at = now(),
            modified_by = p_user_id
        WHERE company_id = p_company_id
          AND bank = p_bank
          AND is_default = true
          AND is_deleted = false;
      END IF;

      INSERT INTO public.company_bank_config (
        company_id,
        label,
        bank,
        debit_account_number,
        transaction_type,
        beneficiary_code,
        is_default,
        created_by
      )
      VALUES (
        p_company_id,
        p_label,
        p_bank,
        p_debit_account_number,
        p_transaction_type,
        p_beneficiary_code,
        v_final_default,
        p_user_id
      )
      RETURNING id INTO p_id;
    END;
    $BODY$;

    DROP PROCEDURE IF EXISTS public.sp_update_company_bank_config(uuid, uuid, character varying, character varying, character varying, character varying, character varying, boolean, uuid);
    CREATE OR REPLACE PROCEDURE public.sp_update_company_bank_config(
      IN p_id uuid,
      IN p_company_id uuid,
      IN p_label character varying,
      IN p_bank character varying,
      IN p_debit_account_number character varying,
      IN p_transaction_type character varying,
      IN p_beneficiary_code character varying,
      IN p_is_default boolean,
      IN p_user_id uuid
    )
    LANGUAGE plpgsql
    AS $BODY$
    DECLARE
      v_old_bank character varying;
      v_old_default boolean;
      v_other_exists boolean;
      v_final_default boolean;
    BEGIN
      SELECT bank, is_default
      INTO v_old_bank, v_old_default
      FROM public.company_bank_config
      WHERE id = p_id
        AND company_id = p_company_id
        AND is_deleted = false;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Bank account not found';
      END IF;

      SELECT EXISTS (
        SELECT 1
        FROM public.company_bank_config
        WHERE company_id = p_company_id
          AND bank = p_bank
          AND id <> p_id
          AND is_deleted = false
      ) INTO v_other_exists;

      IF NOT v_other_exists THEN
        v_final_default := true;
      ELSIF COALESCE(p_is_default, false) THEN
        v_final_default := true;
      ELSIF v_old_default AND v_old_bank = p_bank THEN
        -- Unchecking default when other accounts exist: promote oldest other account
        v_final_default := false;
      ELSE
        v_final_default := false;
      END IF;

      IF v_final_default THEN
        UPDATE public.company_bank_config
        SET is_default = false,
            modified_at = now(),
            modified_by = p_user_id
        WHERE company_id = p_company_id
          AND bank = p_bank
          AND id <> p_id
          AND is_default = true
          AND is_deleted = false;
      END IF;

      UPDATE public.company_bank_config
      SET label = p_label,
          bank = p_bank,
          debit_account_number = p_debit_account_number,
          transaction_type = p_transaction_type,
          beneficiary_code = p_beneficiary_code,
          is_default = v_final_default,
          modified_at = now(),
          modified_by = p_user_id
      WHERE id = p_id
        AND company_id = p_company_id
        AND is_deleted = false;

      -- If the account left its old bank without a default, promote one in old bank
      IF v_old_bank <> p_bank AND v_old_default THEN
        UPDATE public.company_bank_config
        SET is_default = true,
            modified_at = now(),
            modified_by = p_user_id
        WHERE id = (
          SELECT id
          FROM public.company_bank_config
          WHERE company_id = p_company_id
            AND bank = v_old_bank
            AND is_deleted = false
          ORDER BY created_at ASC
          LIMIT 1
        );
      END IF;

      -- If default was unchecked on the same bank, ensure another account becomes default
      IF v_old_bank = p_bank AND v_old_default AND NOT v_final_default THEN
        UPDATE public.company_bank_config
        SET is_default = true,
            modified_at = now(),
            modified_by = p_user_id
        WHERE id = (
          SELECT id
          FROM public.company_bank_config
          WHERE company_id = p_company_id
            AND bank = p_bank
            AND id <> p_id
            AND is_deleted = false
          ORDER BY created_at ASC
          LIMIT 1
        );
      END IF;
    END;
    $BODY$;

    DROP PROCEDURE IF EXISTS public.sp_set_default_company_bank_config(uuid, uuid, uuid);
    CREATE OR REPLACE PROCEDURE public.sp_set_default_company_bank_config(
      IN p_id uuid,
      IN p_company_id uuid,
      IN p_user_id uuid
    )
    LANGUAGE plpgsql
    AS $BODY$
    DECLARE
      v_bank character varying;
    BEGIN
      SELECT bank INTO v_bank
      FROM public.company_bank_config
      WHERE id = p_id
        AND company_id = p_company_id
        AND is_deleted = false;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Bank account not found';
      END IF;

      UPDATE public.company_bank_config
      SET is_default = false,
          modified_at = now(),
          modified_by = p_user_id
      WHERE company_id = p_company_id
        AND bank = v_bank
        AND id <> p_id
        AND is_default = true
        AND is_deleted = false;

      UPDATE public.company_bank_config
      SET is_default = true,
          modified_at = now(),
          modified_by = p_user_id
      WHERE id = p_id
        AND company_id = p_company_id
        AND is_deleted = false;
    END;
    $BODY$;

    DROP PROCEDURE IF EXISTS public.sp_delete_company_bank_config(uuid, uuid, uuid);
    CREATE OR REPLACE PROCEDURE public.sp_delete_company_bank_config(
      IN p_id uuid,
      IN p_company_id uuid,
      IN p_user_id uuid
    )
    LANGUAGE plpgsql
    AS $BODY$
    DECLARE
      v_bank character varying;
      v_was_default boolean;
    BEGIN
      SELECT bank, is_default
      INTO v_bank, v_was_default
      FROM public.company_bank_config
      WHERE id = p_id
        AND company_id = p_company_id
        AND is_deleted = false;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Bank account not found';
      END IF;

      UPDATE public.company_bank_config
      SET is_deleted = true,
          is_default = false,
          modified_at = now(),
          modified_by = p_user_id
      WHERE id = p_id
        AND company_id = p_company_id;

      IF v_was_default THEN
        UPDATE public.company_bank_config
        SET is_default = true,
            modified_at = now(),
            modified_by = p_user_id
        WHERE id = (
          SELECT id
          FROM public.company_bank_config
          WHERE company_id = p_company_id
            AND bank = v_bank
            AND is_deleted = false
          ORDER BY created_at ASC
          LIMIT 1
        );
      END IF;
    END;
    $BODY$;

    -- Keep legacy sp_upsert_company_bank_config working on default ICICI account
    DROP PROCEDURE IF EXISTS public.sp_upsert_company_bank_config(uuid, character varying, character varying, character varying, uuid);
    CREATE OR REPLACE PROCEDURE public.sp_upsert_company_bank_config(
      IN p_company_id uuid,
      IN p_debit_account_number character varying,
      IN p_transaction_type character varying,
      IN p_beneficiary_code character varying,
      IN p_user_id uuid
    )
    LANGUAGE plpgsql
    AS $BODY$
    DECLARE
      v_existing_id uuid;
    BEGIN
      SELECT id INTO v_existing_id
      FROM public.company_bank_config
      WHERE company_id = p_company_id
        AND bank = 'ICICI'
        AND is_deleted = false
      ORDER BY is_default DESC, created_at ASC
      LIMIT 1;

      IF v_existing_id IS NOT NULL THEN
        UPDATE public.company_bank_config
        SET debit_account_number = p_debit_account_number,
            transaction_type = p_transaction_type,
            beneficiary_code = p_beneficiary_code,
            modified_at = now(),
            modified_by = p_user_id
        WHERE id = v_existing_id;
      ELSE
        INSERT INTO public.company_bank_config (
          company_id,
          label,
          bank,
          debit_account_number,
          transaction_type,
          beneficiary_code,
          is_default,
          created_by
        )
        VALUES (
          p_company_id,
          'Primary Account',
          'ICICI',
          p_debit_account_number,
          p_transaction_type,
          p_beneficiary_code,
          true,
          p_user_id
        );
      END IF;
    END;
    $BODY$;

    -- 3. Update sp_get_company_payroll to select a single account via accountId or bank default
    DROP FUNCTION IF EXISTS public.sp_get_company_payroll(uuid, integer, integer);
    DROP FUNCTION IF EXISTS public.sp_get_company_payroll(uuid, integer, integer, uuid, character varying);

    CREATE OR REPLACE FUNCTION public.sp_get_company_payroll(
      p_company_id uuid,
      p_year integer,
      p_month integer,
      p_account_id uuid DEFAULT NULL,
      p_bank character varying DEFAULT 'ICICI'
    )
    RETURNS TABLE(
      pymt_prod_type_code character varying,
      pymt_mode character varying,
      debit_acc_no character varying,
      bnf_name character varying,
      bene_acc_no character varying,
      bene_ifsc character varying,
      amount numeric,
      debit_narr character varying,
      credit_narr character varying,
      mobile_num character varying,
      email_id character varying,
      remark character varying,
      pymt_date date,
      ref_no character varying,
      addl_info1 character varying,
      addl_info2 character varying,
      addl_info3 character varying,
      addl_info4 character varying,
      addl_info5 character varying,
      bank_customer_ref_no character varying
    )
    LANGUAGE sql
    COST 100
    VOLATILE PARALLEL UNSAFE
    ROWS 1000
    AS $BODY$
      SELECT
        'PAB_VENDOR'::VARCHAR,
        cbc.transaction_type::VARCHAR,
        cbc.debit_account_number::VARCHAR,
        (e.first_name || ' ' || e.last_name)::VARCHAR,
        e.bank_account_no::VARCHAR,
        e.ifsc_code::VARCHAR,
        ROUND(s.net_salary)::NUMERIC,
        ('Salary ' || TO_CHAR(make_date(p_year, p_month, 1), 'Mon YYYY'))::VARCHAR,
        ('Salary ' || TO_CHAR(make_date(p_year, p_month, 1), 'Mon YYYY'))::VARCHAR,
        e.phone_number::VARCHAR,
        u.email::VARCHAR,
        ''::VARCHAR,
        (now() AT TIME ZONE 'Asia/Kolkata')::DATE,
        e.employee_id::VARCHAR,
        COALESCE(e.bank_customer_ref_no, '')::VARCHAR,
        ''::VARCHAR,
        ''::VARCHAR,
        ''::VARCHAR,
        ''::VARCHAR,
        e.bank_customer_ref_no::VARCHAR
      FROM public.employee e
      JOIN public.app_user u ON u.id = e.user_id
      LEFT JOIN LATERAL (
        SELECT cbc.debit_account_number, cbc.transaction_type
        FROM public.company_bank_config cbc
        WHERE cbc.company_id = p_company_id
          AND cbc.is_deleted = false
          AND (
            (p_account_id IS NOT NULL AND cbc.id = p_account_id)
            OR (p_account_id IS NULL AND cbc.bank = COALESCE(p_bank, 'ICICI'))
          )
        ORDER BY cbc.is_default DESC, cbc.created_at ASC
        LIMIT 1
      ) cbc ON true
      CROSS JOIN LATERAL public.fn_calculate_employee_salary(e.id, p_year, p_month) s
      WHERE e.company_id = p_company_id
        AND e.is_deleted = false
        AND u.role = 'employee'
      ORDER BY e.first_name ASC;
    $BODY$;

    ALTER FUNCTION public.sp_get_company_payroll(uuid, integer, integer, uuid, character varying)
      OWNER TO postgres;
  `);
};

exports.down = (pgm) => {};
