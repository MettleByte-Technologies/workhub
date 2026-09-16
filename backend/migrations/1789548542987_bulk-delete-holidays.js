/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
    pgm.sql(`CREATE OR REPLACE PROCEDURE sp_bulk_delete_holidays(
  p_holiday_ids uuid[],
  p_modified_by uuid
)
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE holiday
  SET is_deleted = true,
      modified_at = now(),
      modified_by = p_modified_by
  WHERE id = ANY(p_holiday_ids) AND is_deleted = false;
END;
$$;`)
};

exports.down = pgm => {
    pgm.sql(`DROP PROCEDURE IF EXISTS sp_bulk_delete_holidays(uuid[], uuid);`)
};
