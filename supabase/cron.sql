-- Safe to run again: it updates the secrets and replaces the job.
-- Replace both placeholders in a local copy. Never commit real values.
create extension if not exists pg_cron;
create extension if not exists pg_net;
do $do$
declare s record; sid uuid;
begin
  for s in select * from (values
    ('sync_url','https://vtiakwjilxozlobyiuzf.supabase.co/functions/v1/sync-github-repos'),
    ('cron_secret','83ccfb02c249bb6195dfe6a813478d5350a0670079fccdeb82dbd6e76a7e067b')) v(n,val) loop
    if s.val like '%YOUR\_%' then raise exception 'Replace the placeholder for %',s.n; end if;
    select id into sid from vault.secrets where name=s.n;
    if sid is null then perform vault.create_secret(s.val,s.n);
    else perform vault.update_secret(sid,s.val); end if;
  end loop;
end $do$;
select cron.unschedule(jobid) from cron.job where jobname='sync-github';
select cron.schedule('sync-github','*/5 * * * *',$$
  select net.http_post(
    url:=(select decrypted_secret from vault.decrypted_secrets where name='sync_url'),
    headers:=jsonb_build_object('Content-Type','application/json','x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='cron_secret')),
    body:='{}'::jsonb, timeout_milliseconds:=60000);
$$);
-- Check: exactly one job should call the function.
select jobid,jobname,schedule,active from cron.job where command like '%sync_url%';
