/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
  pgm.sql(`
CREATE OR REPLACE PROCEDURE sp_update_project_status(
  p_id           UUID,
  p_status       project_status,
  p_modified_by  UUID
)
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE project
  SET status = p_status,
      modified_at = now(),
      modified_by = p_modified_by
  WHERE id = p_id AND is_deleted = false;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Project not found or already deleted';
  END IF;
END;
$$;
  `);
};

exports.down = pgm => {
  pgm.sql(`
DROP PROCEDURE IF EXISTS sp_update_project_status(UUID, project_status, UUID);
  `);
};
