/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
  // 1. Create the import_job_status enum
  pgm.createType('import_job_status', ['pending', 'processing', 'completed', 'failed']);

  // 2. Create the import_job table
  pgm.createTable('import_job', {
    id: {
      type: 'uuid',
      primaryKey: true,
      default: pgm.func('uuidv7()')
    },
    company_id: {
      type: 'uuid',
      notNull: true,
      references: 'company',
      onDelete: 'CASCADE'
    },
    status: {
      type: 'import_job_status',
      notNull: true,
      default: 'pending'
    },
    file_name: {
      type: 'varchar(255)',
      notNull: true
    },
    total_rows: {
      type: 'integer',
      notNull: true,
      default: 0
    },
    processed_rows: {
      type: 'integer',
      notNull: true,
      default: 0
    },
    success_count: {
      type: 'integer',
      notNull: true,
      default: 0
    },
    error_count: {
      type: 'integer',
      notNull: true,
      default: 0
    },
    row_errors: {
      type: 'jsonb',
      notNull: true,
      default: '[]'
    },
    created_by: {
      type: 'uuid',
      notNull: true,
      references: 'app_user',
      onDelete: 'CASCADE'
    },
    created_at: {
      type: 'timestamptz',
      notNull: true,
      default: pgm.func('now()')
    },
    updated_at: {
      type: 'timestamptz',
      notNull: true,
      default: pgm.func('now()')
    }
  });

  // 3. Create the sp_bulk_import_leaves stored function
  pgm.sql(`
    CREATE OR REPLACE FUNCTION sp_bulk_import_leaves(
      p_leaves JSONB,
      p_company_id UUID,
      p_admin_id UUID
    )
    RETURNS TABLE (
      csv_email TEXT,
      import_status TEXT,
      error_message TEXT
    )
    LANGUAGE plpgsql AS $$
    BEGIN
      RETURN QUERY
      WITH parsed_input AS (
        SELECT 
          (item->>'email') AS email,
          (item->>'from_date')::DATE AS from_date,
          (item->>'to_date')::DATE AS to_date,
          (item->>'total_days')::NUMERIC AS total_days,
          (item->>'reason') AS reason
        FROM jsonb_array_elements(p_leaves) AS item
      ),
      resolved_employees AS (
        SELECT 
          pi.email,
          pi.from_date,
          pi.to_date,
          pi.total_days,
          pi.reason,
          e.id AS employee_id,
          CASE 
            WHEN e.id IS NULL THEN 'failed'
            ELSE 'pending_check'
          END AS status,
          CASE 
            WHEN e.id IS NULL THEN 'Employee email not found in this company'
            ELSE NULL
          END AS error_message
        FROM parsed_input pi
        LEFT JOIN app_user u ON LOWER(u.email) = LOWER(pi.email) AND u.company_id = p_company_id AND u.is_deleted = false AND u.status = 'active'
        LEFT JOIN employee e ON e.user_id = u.id AND e.is_deleted = false
      ),
      overlap_checks AS (
        SELECT 
          re.email,
          re.from_date,
          re.to_date,
          re.total_days,
          re.reason,
          re.employee_id,
          CASE 
            WHEN re.status = 'failed' THEN 'failed'
            WHEN EXISTS (
              SELECT 1 FROM leave_request lr 
              WHERE lr.employee_id = re.employee_id 
                AND lr.is_deleted = false
                AND lr.status = 'approved'
                AND (lr.from_date, lr.to_date) OVERLAPS (re.from_date, re.to_date)
            ) THEN 'failed'
            ELSE 'success'
          END AS status,
          CASE 
            WHEN re.status = 'failed' THEN re.error_message
            WHEN EXISTS (
              SELECT 1 FROM leave_request lr 
              WHERE lr.employee_id = re.employee_id 
                AND lr.is_deleted = false
                AND lr.status = 'approved'
                AND (lr.from_date, lr.to_date) OVERLAPS (re.from_date, re.to_date)
            ) THEN 'Overlaps with an existing approved leave request'
            ELSE NULL
          END AS error_message
        FROM resolved_employees re
      ),
      insertions AS (
        INSERT INTO leave_request (
          employee_id,
          from_date,
          to_date,
          total_days,
          reason,
          status,
          approved_by,
          approved_at,
          created_by
        )
        SELECT 
          oc.employee_id,
          oc.from_date,
          oc.to_date,
          oc.total_days,
          oc.reason,
          'approved'::leave_status,
          p_admin_id,
          now(),
          p_admin_id
        FROM overlap_checks oc
        WHERE oc.status = 'success'
        RETURNING id
      )
      SELECT 
        oc.email,
        oc.status,
        COALESCE(oc.error_message, 'Successfully imported')
      FROM overlap_checks oc;
    END;
    $$;
  `);
};

exports.down = pgm => {
  pgm.sql('DROP FUNCTION IF EXISTS sp_bulk_import_leaves(JSONB, UUID, UUID);');
  pgm.dropTable('import_job');
  pgm.dropType('import_job_status');
};
