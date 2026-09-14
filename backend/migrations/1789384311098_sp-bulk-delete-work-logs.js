/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
    pgm.sql(`CREATE OR REPLACE PROCEDURE sp_bulk_delete_work_logs(
  p_work_log_ids uuid[],
  p_modified_by uuid
)
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE work_log
  SET is_deleted = true,
      modified_at = now(),
      modified_by = p_modified_by
  WHERE id = ANY(p_work_log_ids) AND is_deleted = false;
END;
$$;`)
};

exports.down = pgm => {
    pgm.sql(`DROP PROCEDURE IF EXISTS sp_bulk_delete_work_logs(uuid[], uuid);`)
};
