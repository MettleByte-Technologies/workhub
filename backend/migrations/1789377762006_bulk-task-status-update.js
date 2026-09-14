/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
    pgm.sql(`
        -- 1. Bulk change status
CREATE OR REPLACE PROCEDURE sp_bulk_update_task_status(
  p_task_ids uuid[],
  p_new_status task_status,
  p_modified_by uuid
)
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE task
  SET status = p_new_status,
      modified_at = now(),
      modified_by = p_modified_by
  WHERE id = ANY(p_task_ids) AND is_deleted = false;
END;
$$;

-- 2. Bulk delete tasks
CREATE OR REPLACE PROCEDURE sp_bulk_delete_tasks(
  p_task_ids uuid[],
  p_modified_by uuid
)
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE task
  SET is_deleted = true,
      modified_at = now(),
      modified_by = p_modified_by
  WHERE id = ANY(p_task_ids) AND is_deleted = false;
END;
$$;`)
};

exports.down = pgm => {
    pgm.sql(`
        DROP PROCEDURE IF EXISTS sp_bulk_update_task_status(uuid[], task_status, uuid);
        DROP PROCEDURE IF EXISTS sp_bulk_delete_tasks(uuid[], uuid);
    `);
};
