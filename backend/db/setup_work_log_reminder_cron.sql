-- Standalone Supabase Cron setup for Work Log Reminders.
-- Run manually in the Supabase SQL Editor (NOT part of backend migrations).
--
-- Prerequisites:
-- Create these two secrets in Supabase Vault (Project Settings -> Vault) or uncomment below:
--   SELECT vault.create_secret('https://your-backend.onrender.com', 'backend_url');
--   SELECT vault.create_secret('your-strong-random-secret', 'reminder_cron_secret');

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Remove existing schedule if re-running this script
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'work-log-reminders-daily') THEN
    PERFORM cron.unschedule('work-log-reminders-daily');
  END IF;
END $$;

-- Runs at 14:30 UTC and 14:45 UTC (8:00 PM and 8:15 PM IST), Monday to Friday.
-- The 8:15 PM run retries any reminders marked 'failed' or stuck in 'pending' (> 10 min).
-- Employees already marked 'sent' for the day are skipped automatically.
-- Timeout is 120000 ms (120 s) to handle Render free-tier cold starts.
SELECT cron.schedule(
  'work-log-reminders-daily',
  '30,45 14 * * 1-5',
  $$
  SELECT net.http_post(
    url := rtrim(
      (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'backend_url'),
      '/'
    ) || '/api/work-log-reminders/run',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'X-Cron-Secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'reminder_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $$
);
