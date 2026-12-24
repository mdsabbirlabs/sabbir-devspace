create table if not exists public.repositories(id bigint primary key,name text not null,full_name text not null,description text,html_url text not null,homepage text,language text,stargazers_count int not null default 0,forks_count int not null default 0,is_fork boolean not null default false,visibility text not null,pushed_at timestamptz,updated_at timestamptz,synced_at timestamptz default now());
create table if not exists public.project_settings(repo_id bigint primary key references public.repositories(id) on delete cascade,pinned boolean not null default false,pin_order int not null default 0,updated_at timestamptz default now());
create table if not exists public.admin_users(user_id uuid primary key references auth.users(id) on delete cascade,created_at timestamptz default now());
create table if not exists public.site_settings(key text primary key,value jsonb not null,updated_at timestamptz default now());
create table if not exists public.sync_logs(id bigint generated always as identity primary key,status text not null,added_count int default 0,updated_count int default 0,deleted_count int default 0,total_count int default 0,error_message text,started_at timestamptz,completed_at timestamptz default now());
create index if not exists repo_pushed on public.repositories(pushed_at desc);
create index if not exists log_status on public.sync_logs(status,id desc);

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.admin_users where user_id=auth.uid()) $$;

alter table public.repositories enable row level security;
alter table public.project_settings enable row level security;
alter table public.admin_users enable row level security;
alter table public.site_settings enable row level security;
alter table public.sync_logs enable row level security;
drop policy if exists repo_read on public.repositories;
create policy repo_read on public.repositories for select using(visibility='public');
drop policy if exists pin_read on public.project_settings;
create policy pin_read on public.project_settings for select using(pinned or public.is_admin());
drop policy if exists pin_admin on public.project_settings;
create policy pin_admin on public.project_settings for all to authenticated using(public.is_admin()) with check(public.is_admin());
drop policy if exists site_read on public.site_settings;
create policy site_read on public.site_settings for select using(key='profile');
drop policy if exists site_admin on public.site_settings;
create policy site_admin on public.site_settings for all to authenticated using(public.is_admin()) with check(public.is_admin());
drop policy if exists log_admin on public.sync_logs;
create policy log_admin on public.sync_logs for select to authenticated using(public.is_admin());

revoke all on public.repositories,public.project_settings,public.admin_users,public.site_settings,public.sync_logs from anon,authenticated;
grant select on public.repositories,public.project_settings,public.site_settings to anon,authenticated;
grant insert,update,delete on public.project_settings,public.site_settings to authenticated;
grant select on public.sync_logs to authenticated;
grant all on public.repositories,public.sync_logs to service_role;

drop function if exists public.apply_sync(jsonb,timestamptz);
-- One transaction: upsert, delete missing (pins cascade), log.
create or replace function public.apply_sync(repos jsonb,started timestamptz,token uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare a int; u int; d int; t int;
begin
  if jsonb_typeof(repos)<>'array' then raise exception 'invalid payload'; end if;
  perform pg_advisory_xact_lock(727274);
  perform 1 from public.sync_lock l where l.owner=apply_sync.token and l.until>now() for update;
  if not found then raise exception 'sync lock lost; nothing changed'; end if;
  if exists(select 1 from public.sync_logs l where l.status='success' and l.started_at>=apply_sync.started) then raise exception 'stale sync discarded'; end if;
  create temp table incoming on commit drop as select * from jsonb_populate_recordset(null::public.repositories,repos);
  select count(*) into t from incoming;
  select count(*) into a from incoming i where not exists(select 1 from public.repositories r where r.id=i.id);
  select count(*) into u from incoming i join public.repositories r using(id)
    where (to_jsonb(i)-'synced_at') is distinct from (to_jsonb(r)-'synced_at');
  delete from public.repositories r where not exists(select 1 from incoming i where i.id=r.id);
  get diagnostics d=row_count;
  insert into public.repositories select id,name,full_name,description,html_url,homepage,language,stargazers_count,forks_count,is_fork,visibility,pushed_at,updated_at,now() from incoming
  on conflict(id) do update set name=excluded.name,full_name=excluded.full_name,description=excluded.description,html_url=excluded.html_url,homepage=excluded.homepage,language=excluded.language,stargazers_count=excluded.stargazers_count,forks_count=excluded.forks_count,is_fork=excluded.is_fork,visibility=excluded.visibility,pushed_at=excluded.pushed_at,updated_at=excluded.updated_at,synced_at=now();
  insert into public.sync_logs(status,added_count,updated_count,deleted_count,total_count,started_at) values('success',a,u,d,t,started);
  return jsonb_build_object('added',a,'updated',u,'deleted',d,'total',t);
end $$;
revoke execute on function public.apply_sync(jsonb,timestamptz,uuid) from public,anon,authenticated;
grant execute on function public.apply_sync(jsonb,timestamptz,uuid) to service_role;

grant execute on function public.is_admin() to anon,authenticated;

-- One sync at a time. Only the owner can renew or release; apply_sync checks ownership.
create table if not exists public.sync_lock(id boolean primary key,until timestamptz not null);
alter table public.sync_lock add column if not exists owner uuid;
alter table public.sync_lock enable row level security;
revoke all on public.sync_lock from anon,authenticated;
drop function if exists public.lock_sync(boolean);
create or replace function public.lock_sync(token uuid,release boolean default false) returns boolean language plpgsql security definer set search_path='' as $$
begin
  if release then delete from public.sync_lock l where l.owner=lock_sync.token; return true; end if;
  insert into public.sync_lock as l(id,until,owner) values(true,now()+interval '4 minutes',lock_sync.token)
  on conflict(id) do update set until=excluded.until,owner=excluded.owner where l.owner=excluded.owner or l.until<now();
  return found;
end $$;
revoke execute on function public.lock_sync(uuid,boolean) from public,anon,authenticated;
grant execute on function public.lock_sync(uuid,boolean) to service_role;

-- The public profile may hold only these fields.
alter table public.site_settings drop constraint if exists profile_fields;
alter table public.site_settings add constraint profile_fields check(key<>'profile' or
  value - array['name','title','description','portfolio','email','github','linkedin','facebook','instagram','x','social_links'] = '{}'::jsonb);
