/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
    pgm.sql(`
        CREATE TABLE uploaded_files (
            id SERIAL PRIMARY KEY,
            original_name VARCHAR(255) NOT NULL,
            telegram_file_id VARCHAR(255) NOT NULL,
            iv VARCHAR(255) NOT NULL,
            auth_tag VARCHAR(255) NOT NULL,
            mime_type VARCHAR(100),
            size_bytes INTEGER,
            uploaded_by VARCHAR(100),
            created_at TIMESTAMP DEFAULT NOW()
        );
    `);
};

exports.down = pgm => {
    pgm.sql(`DROP TABLE uploaded_files;`);
};