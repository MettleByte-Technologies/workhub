/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
    pgm.sql(`
DO $$
DECLARE
    cname text;
BEGIN
    SELECT conname INTO cname
    FROM pg_constraint
    WHERE conrelid = 'public.holiday'::regclass
    AND contype = 'u';

    IF cname IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.holiday DROP CONSTRAINT %I', cname);
    END IF;
END $$;

CREATE UNIQUE INDEX idx_holiday_company_date_active 
ON public.holiday(company_id, holiday_date) 
WHERE is_deleted = false;
    `);
};

exports.down = pgm => {
    pgm.sql(`
DROP INDEX idx_holiday_company_date_active;

ALTER TABLE public.holiday
ADD CONSTRAINT holiday_company_id_holiday_date_key UNIQUE (company_id, holiday_date);
    `);
};