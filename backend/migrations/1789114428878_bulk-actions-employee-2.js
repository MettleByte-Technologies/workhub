/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
    pgm.sql(`DROP PROCEDURE IF EXISTS public.sp_bulk_delete_employee(uuid[], uuid);

CREATE OR REPLACE PROCEDURE public.sp_bulk_delete_employee(
  IN p_employee_ids uuid[],
  IN p_modified_by uuid
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_user_ids uuid[];
BEGIN
  -- Get all linked user_ids first
  SELECT ARRAY_AGG(user_id) INTO v_user_ids
  FROM employee
  WHERE id = ANY(p_employee_ids);

  -- Delete employees (CASCADE handles child tables)
  DELETE FROM employee
  WHERE id = ANY(p_employee_ids);

  -- Then delete the app_users
  DELETE FROM app_user
  WHERE id = ANY(v_user_ids);
END;
$$;`)
};

exports.down = pgm => {
    pgm.sql(`DROP PROCEDURE IF EXISTS public.sp_bulk_delete_employee(uuid[], uuid)`);
};
