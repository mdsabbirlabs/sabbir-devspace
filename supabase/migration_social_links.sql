-- Run this once in Supabase SQL Editor to allow custom social links in profile settings.
alter table public.site_settings
  drop constraint if exists profile_fields;

alter table public.site_settings
  add constraint profile_fields check (
    key <> 'profile'
    or value - array[
      'name','title','description','portfolio','email',
      'github','linkedin','facebook','instagram','x','social_links'
    ] = '{}'::jsonb
  );
