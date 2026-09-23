exports.up = (pgm) => {
  pgm.addColumns('employee', {
    telegram_file_id: { type: 'varchar(255)' },
    telegram_iv: { type: 'varchar(255)' },
    telegram_auth_tag: { type: 'varchar(255)' },
    telegram_mime_type: { type: 'varchar(100)' },
  });
};

exports.down = (pgm) => {
  pgm.dropColumns('employee', ['telegram_file_id', 'telegram_iv', 'telegram_auth_tag', 'telegram_mime_type']);
};
