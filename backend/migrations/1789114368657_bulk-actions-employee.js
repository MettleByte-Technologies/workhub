/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
    pgm.sql(`DROP PROCEDURE IF EXISTS public.sp_delete_employee(uuid, uuid);

CREATE OR REPLACE PROCEDURE public.sp_delete_employee(
  IN p_employee_id uuid,
  IN p_modified_by uuid
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_user_id uuid;
BEGIN
  -- Get the linked user_id first
  SELECT user_id INTO v_user_id
  FROM employee
  WHERE id = p_employee_id;

  -- Delete employee (CASCADE handles child tables)
  DELETE FROM employee
  WHERE id = p_employee_id;

  -- Then delete the app_user
  DELETE FROM app_user
  WHERE id = v_user_id;
END;
$$;`)
};

exports.down = pgm => {
    pgm.sql(`DROP PROCEDURE IF EXISTS public.sp_delete_employee(uuid, uuid)`);
};
