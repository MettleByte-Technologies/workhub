/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = pgm => {
    pgm.sql(`-- Drop old constraint
ALTER TABLE public.holiday
DROP CONSTRAINT holiday_company_id_holiday_date_key;

-- Add partial unique index (only for non-deleted)
CREATE UNIQUE INDEX idx_holiday_company_date_active 
ON public.holiday(company_id, holiday_date) 
WHERE is_deleted = false;`)
};

exports.down = pgm => {
    pgm.sql(`-- Drop partial unique index
DROP INDEX idx_holiday_company_date_active;

-- Add old constraint
ALTER TABLE public.holiday
ADD CONSTRAINT holiday_company_id_holiday_date_key UNIQUE (company_id, holiday_date);`)
};
