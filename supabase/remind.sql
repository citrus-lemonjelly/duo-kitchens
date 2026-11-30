-- Duo Kitchens: the weekly reminders job. Run after schema.sql, once the `remind` function is deployed.
-- Calls the `remind` edge function a few minutes past every hour. The function decides who is due
-- (Thursday 6pm / Friday 9am on each phone's clock).
--
-- It needs the function's key in the vault first, the same value as the REMIND_KEY function secret:
--   select vault.create_secret('<the key>', 'duo_remind_key');
-- Replace <project-ref> below with your project's ref. Safe to run again.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobid) from cron.job where jobname = 'duo-remind';

select cron.schedule(
  'duo-remind',
  '5 * * * *',
  $job$
  select net.http_post(
    url := 'https://<project-ref>.supabase.co/functions/v1/remind',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-remind-key', (select decrypted_secret from vault.decrypted_secrets where name = 'duo_remind_key')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $job$
);
