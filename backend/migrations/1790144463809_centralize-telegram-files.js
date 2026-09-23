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
  // 1. Create the central telegram_file table
  pgm.createTable('telegram_file', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    telegram_file_id: { type: 'varchar(255)', notNull: true },
    iv: { type: 'varchar(255)', notNull: true },
    auth_tag: { type: 'varchar(255)', notNull: true },
    original_name: { type: 'varchar(255)' },
    mime_type: { type: 'varchar(100)' },
    size_bytes: { type: 'integer' },
    created_at: { type: 'timestamp', default: pgm.func('current_timestamp') }
  });

  // 2. Add profile_image_id to employee
  pgm.addColumns('employee', {
    profile_image_id: { type: 'uuid', references: 'telegram_file(id)', onDelete: 'SET NULL' }
  });

  // 3. Migrate existing telegram file data from employee to telegram_file
  pgm.sql(`
    DO $$
    DECLARE
      emp RECORD;
      new_file_id UUID;
    BEGIN
      FOR emp IN 
        SELECT id, telegram_file_id, telegram_iv, telegram_auth_tag, telegram_mime_type 
        FROM employee 
        WHERE telegram_file_id IS NOT NULL 
      LOOP
        INSERT INTO telegram_file (telegram_file_id, iv, auth_tag, mime_type)
        VALUES (emp.telegram_file_id, emp.telegram_iv, emp.telegram_auth_tag, emp.telegram_mime_type)
        RETURNING id INTO new_file_id;

        UPDATE employee SET profile_image_id = new_file_id WHERE id = emp.id;
      END LOOP;
    END $$;
  `);

  // 4. Drop old duplicate columns from employee
  pgm.dropColumns('employee', ['telegram_file_id', 'telegram_iv', 'telegram_auth_tag', 'telegram_mime_type']);

  // 5. Create File SPs
  pgm.sql(`
    CREATE OR REPLACE PROCEDURE sp_create_telegram_file(
      p_telegram_file_id VARCHAR(255),
      p_iv VARCHAR(255),
      p_auth_tag VARCHAR(255),
      p_original_name VARCHAR(255),
      p_mime_type VARCHAR(100),
      p_size_bytes INTEGER,
      OUT p_id UUID
    ) LANGUAGE plpgsql AS $$
    BEGIN
      INSERT INTO telegram_file (telegram_file_id, iv, auth_tag, original_name, mime_type, size_bytes)
      VALUES (p_telegram_file_id, p_iv, p_auth_tag, p_original_name, p_mime_type, p_size_bytes)
      RETURNING id INTO p_id;
    END;
    $$;
  `);

  pgm.sql(`
    CREATE OR REPLACE FUNCTION sp_get_telegram_file(p_id UUID)
    RETURNS TABLE (
      telegram_file_id VARCHAR(255),
      iv VARCHAR(255),
      auth_tag VARCHAR(255),
      original_name VARCHAR(255),
      mime_type VARCHAR(100),
      size_bytes INTEGER
    ) LANGUAGE plpgsql AS $$
    BEGIN
      RETURN QUERY
      SELECT t.telegram_file_id, t.iv, t.auth_tag, t.original_name, t.mime_type, t.size_bytes
      FROM telegram_file t
      WHERE t.id = p_id;
    END;
    $$;
  `);

  // 6. Replace Employee SPs to use the new reference
  pgm.sql(`
    CREATE OR REPLACE PROCEDURE sp_update_employee_profile_image(
      p_user_id UUID,
      p_profile_image_id UUID,
      p_photo_url TEXT
    )
    LANGUAGE plpgsql
    AS $$
    BEGIN
      UPDATE employee
      SET 
        profile_image_id = p_profile_image_id,
        photo_url = p_photo_url,
        modified_at = NOW(),
        modified_by = p_user_id
      WHERE user_id = p_user_id AND is_deleted = false;
    END;
    $$;
  `);

  pgm.sql(`
    DROP FUNCTION IF EXISTS sp_get_employee_profile_image(UUID);
    CREATE OR REPLACE FUNCTION sp_get_employee_profile_image(p_user_id UUID)
    RETURNS TABLE (
      profile_image_id UUID
    )
    LANGUAGE plpgsql
    AS $$
    BEGIN
      RETURN QUERY
      SELECT e.profile_image_id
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
  pgm.sql('DROP PROCEDURE IF EXISTS sp_update_employee_profile_image(UUID, UUID, TEXT);');
  pgm.sql('DROP FUNCTION IF EXISTS sp_get_telegram_file(UUID);');
  pgm.sql('DROP PROCEDURE IF EXISTS sp_create_telegram_file(VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, INTEGER);');

  pgm.addColumns('employee', {
    telegram_file_id: { type: 'varchar(255)' },
    telegram_iv: { type: 'varchar(255)' },
    telegram_auth_tag: { type: 'varchar(255)' },
    telegram_mime_type: { type: 'varchar(100)' },
  });

  // Inverse data migration
  pgm.sql(`
    DO $$
    DECLARE
      emp RECORD;
    BEGIN
      FOR emp IN 
        SELECT e.id, t.telegram_file_id, t.iv, t.auth_tag, t.mime_type
        FROM employee e
        JOIN telegram_file t ON e.profile_image_id = t.id
      LOOP
        UPDATE employee 
        SET 
          telegram_file_id = emp.telegram_file_id,
          telegram_iv = emp.iv,
          telegram_auth_tag = emp.auth_tag,
          telegram_mime_type = emp.mime_type
        WHERE id = emp.id;
      END LOOP;
    END $$;
  `);

  pgm.dropColumns('employee', ['profile_image_id']);
  pgm.dropTable('telegram_file', { ifExists: true });
};
