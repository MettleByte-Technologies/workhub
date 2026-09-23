-- Table: public.payroll_slip

-- DROP TABLE IF EXISTS public.payroll_slip;

CREATE TABLE IF NOT EXISTS public.payroll_slip
(
    id uuid NOT NULL DEFAULT uuidv7(),
    employee_id uuid NOT NULL,
    year integer NOT NULL,
    month integer NOT NULL,
    file_path character varying COLLATE pg_catalog."default" NOT NULL,
    file_size integer,
    generated_at timestamp with time zone NOT NULL DEFAULT now(),
    created_by uuid,
    is_deleted boolean NOT NULL DEFAULT false,
    CONSTRAINT payroll_slip_pkey PRIMARY KEY (id),
    CONSTRAINT payroll_slip_employee_id_fkey FOREIGN KEY (employee_id)
        REFERENCES public.employee (id) MATCH SIMPLE
        ON UPDATE NO ACTION
        ON DELETE CASCADE,
    CONSTRAINT payroll_slip_month_check CHECK (month >= 1 AND month <= 12)
)

TABLESPACE pg_default;

ALTER TABLE IF EXISTS public.payroll_slip
    OWNER to postgres;