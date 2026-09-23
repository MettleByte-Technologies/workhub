/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
    pgm.sql(`DROP FUNCTION IF EXISTS sp_get_employee_compoents(p_employee_id uuid);
        CREATE OR REPLACE FUNCTION sp_get_employee_compoents(p_employee_id uuid)
RETURNS TABLE(
    component_id uuid,
    component_name character varying,
    category component_category,
    schedule component_schedule,
    amount numeric
)
AS $$
BEGIN
    RETURN QUERY
    SELECT
        ec.component_id,
        c.name,
        c.category,
        c.schedule,
        ec.amount
    FROM employee_salary_component AS ec
    LEFT JOIN salary_component_catalog AS c
        ON c.id = ec.component_id
    WHERE ec.employee_id = p_employee_id
      AND ec.is_deleted = false;
END;
$$
LANGUAGE plpgsql;`)
};

exports.down = pgm => {
    pgm.sql(`DROP FUNCTION IF EXISTS sp_get_employee_compoents(p_employee_id uuid)`);
};
