-- Creates or updates the hourly tap sync timer.
-- Run this in the SQL Editor of the Supabase project that holds omb_price_book.
-- The GitHub token is not stored here. Save it in Vault as ohmybeer_actions_token -- pragma: allowlist secret
-- before the job can dispatch ci-sync.yml. See docs/ci-cd.md.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'ohmybeer-sync-deploy', -- pragma: allowlist secret
  '0 * * * *',
  $cron$
  -- Starts Tap sync on GitHub: ci-sync.yml on master.
  -- Sends nothing until the Vault secret ohmybeer_actions_token exists. -- pragma: allowlist secret
  select net.http_post(
    url := 'https://api.github.com/repos/Saturnych/ohmybeer.ru/actions/workflows/ci-sync.yml/dispatches', -- pragma: allowlist secret
    body := '{"ref":"master"}'::jsonb,
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || btrim(s.decrypted_secret, E' \t\r\n'),
      'Accept', 'application/vnd.github+json',
      'Content-Type', 'application/json',
      'User-Agent', 'ohmybeer-cron' -- pragma: allowlist secret
    ),
    timeout_milliseconds := 10000
  )
  from vault.decrypted_secrets s
  where s.name = 'ohmybeer_actions_token' -- pragma: allowlist secret
  limit 1;
  $cron$
);
