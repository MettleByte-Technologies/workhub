/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
  pgm.sql(`
    DROP FUNCTION IF EXISTS public.sp_get_company_payroll(uuid, integer, integer);

    CREATE OR REPLACE FUNCTION public.sp_get_company_payroll(
        p_company_id uuid,
        p_year integer,
        p_month integer)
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
    LANGUAGE 'sql'
    COST 100
    VOLATILE PARALLEL UNSAFE
    ROWS 1000

    AS $BODY$
      SELECT 
        'PAB_VENDOR'::VARCHAR,                                   -- Fixed (not in bank config)
        cbc.transaction_type::VARCHAR,                           -- From bank config
        cbc.debit_account_number::VARCHAR,                       -- From bank config
        (e.first_name || ' ' || e.last_name)::VARCHAR,           -- bnf_name
        e.bank_account_no::VARCHAR,                              -- bene_acc_no
        e.ifsc_code::VARCHAR,                                    -- bene_ifsc
        ROUND(s.net_salary)::NUMERIC,                            -- amount
        ('Salary ' || TO_CHAR(make_date(p_year, p_month, 1), 'Mon YYYY'))::VARCHAR,
        ('Salary ' || TO_CHAR(make_date(p_year, p_month, 1), 'Mon YYYY'))::VARCHAR,
        e.phone_number::VARCHAR,                                 -- mobile_num
        u.email::VARCHAR,                                        -- email_id
        ''::VARCHAR,                                             -- remark
        (now() AT TIME ZONE 'Asia/Kolkata')::DATE,               -- pymt_date
        e.employee_id::VARCHAR,                                  -- ref_no
        COALESCE(e.bank_customer_ref_no, '')::VARCHAR,           -- addl_info1 (bank_customer_ref_no)
        ''::VARCHAR,                                             -- addl_info2-5
        ''::VARCHAR,
        ''::VARCHAR,
        ''::VARCHAR,
        e.bank_customer_ref_no::VARCHAR                          -- bank_customer_ref_no
      FROM employee e
      JOIN app_user u ON u.id = e.user_id
      JOIN company_bank_config cbc ON cbc.company_id = p_company_id
      CROSS JOIN LATERAL fn_calculate_employee_salary(e.id, p_year, p_month) s
      WHERE e.company_id = p_company_id
        AND e.is_deleted = false
        AND u.role = 'employee'
        AND cbc.is_deleted = false
      ORDER BY e.first_name ASC;
    $BODY$;

    ALTER FUNCTION public.sp_get_company_payroll(uuid, integer, integer)
        OWNER TO postgres;
  `);
};

exports.down = pgm => {};
