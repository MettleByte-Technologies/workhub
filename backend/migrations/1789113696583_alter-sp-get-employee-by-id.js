/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
    pgm.sql(`
    DROP FUNCTION IF EXISTS public.sp_get_employee_by_id(uuid);

    CREATE OR REPLACE FUNCTION public.sp_get_employee_by_id(
        p_employee_id uuid)
        RETURNS TABLE(employee_id uuid, employee_code integer, email character varying, status user_status, first_name character varying, last_name character varying, designation character varying, joining_date date, salary numeric, bank_account_no character varying, ifsc_code character varying, bank_customer_ref_no character varying, date_of_birth date, phone_number character varying, photo_url text, onboarding_completed boolean, pan_no character varying, last_login_at date, must_change_password boolean, components jsonb) 
        LANGUAGE 'sql'
        COST 100
        VOLATILE PARALLEL UNSAFE
        ROWS 1000

    AS $BODY$
    SELECT e.id, e.employee_id, u.email, u.status,
            e.first_name, e.last_name, e.designation, e.joining_date, e.salary,
            e.bank_account_no, e.ifsc_code, e.bank_customer_ref_no,
            e.date_of_birth, e.phone_number, e.photo_url, e.onboarding_completed, e.pan_card, u.last_login_at, u.must_change_password,
            COALESCE(
            (SELECT jsonb_agg(jsonb_build_object(
                'componentId', c.id, 'name', c.name, 'category', c.category,
                'schedule', c.schedule, 'releaseMonth', c.release_month, 'amount', esc.amount
                ))
                FROM employee_salary_component esc
                JOIN salary_component_catalog c ON c.id = esc.component_id
                WHERE esc.employee_id = e.id AND esc.is_active = true AND esc.is_deleted = false
            ), '[]'::jsonb
            ) AS components
    FROM employee e
    JOIN app_user u ON u.id = e.user_id
    WHERE e.id = p_employee_id AND e.is_deleted = false;
    $BODY$;
`)
};

exports.down = pgm => {
    pgm.sql(`DROP FUNCTION IF EXISTS public.sp_get_employee_by_id(uuid)`);
};
