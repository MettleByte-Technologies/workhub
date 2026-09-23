/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
exports.shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
exports.up = (pgm) => {
  // 1. Drop uploaded_files table as it is no longer required and bypasses the architecture
  pgm.dropTable('uploaded_files', { ifExists: true });

  // 2. Create procedure to update employee profile image
  pgm.sql(`
    CREATE OR REPLACE PROCEDURE sp_update_employee_profile_image(
      p_user_id UUID,
      p_telegram_file_id VARCHAR(255),
      p_telegram_iv VARCHAR(255),
      p_telegram_auth_tag VARCHAR(255),
      p_telegram_mime_type VARCHAR(255),
      p_photo_url TEXT
    )
    LANGUAGE plpgsql
    AS $$
    BEGIN
      UPDATE employee
      SET 
        telegram_file_id = p_telegram_file_id,
        telegram_iv = p_telegram_iv,
        telegram_auth_tag = p_telegram_auth_tag,
        telegram_mime_type = p_telegram_mime_type,
        photo_url = p_photo_url,
        modified_at = NOW(),
        modified_by = p_user_id
      WHERE user_id = p_user_id AND is_deleted = false;
    END;
    $$;
  `);

  // 3. Create function to get employee profile image details
  pgm.sql(`
    CREATE OR REPLACE FUNCTION sp_get_employee_profile_image(p_user_id UUID)
    RETURNS TABLE (
      telegram_file_id VARCHAR(255),
      telegram_iv VARCHAR(255),
      telegram_auth_tag VARCHAR(255),
      telegram_mime_type VARCHAR(255)
    )
    LANGUAGE plpgsql
    AS $$
    BEGIN
      RETURN QUERY
      SELECT 
        e.telegram_file_id,
        e.telegram_iv,
        e.telegram_auth_tag,
        e.telegram_mime_type
      FROM employee e
      WHERE e.user_id = p_user_id AND e.is_deleted = false;
    END;
    $$;
  `);
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
exports.down = (pgm) => {
  pgm.sql('DROP FUNCTION IF EXISTS sp_get_employee_profile_image(UUID);');
  pgm.sql('DROP PROCEDURE IF EXISTS sp_update_employee_profile_image(UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, TEXT);');
  
  pgm.createTable('uploaded_files', {
    id: { type: 'uuid', default: pgm.func('uuid_generate_v4()'), primaryKey: true },
    original_name: { type: 'varchar(255)', notNull: true },
    telegram_file_id: { type: 'varchar(255)', notNull: true },
    iv: { type: 'varchar(255)', notNull: true },
    auth_tag: { type: 'varchar(255)', notNull: true },
    mime_type: { type: 'varchar(255)' },
    size_bytes: { type: 'integer' },
    uploaded_by: { type: 'varchar(255)' },
    created_at: { type: 'timestamp', default: pgm.func('current_timestamp') }
  });
};
