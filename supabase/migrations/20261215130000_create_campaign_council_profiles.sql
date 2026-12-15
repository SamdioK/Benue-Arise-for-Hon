-- Campaign Council officer profile manager
begin;
create table if not exists arise_site.campaign_council_profiles (
 id uuid primary key default gen_random_uuid(),
 section_name text not null,
 officer_name text not null,
 designation text not null,
 photo_path text not null,
 biography text,
 status text not null default 'draft' check(status in ('draft','published','archived')),
 published_at timestamptz,
 created_by uuid references auth.users(id) on delete set null default auth.uid(),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(section_name,officer_name)
);
create index if not exists campaign_council_profiles_public_idx on arise_site.campaign_council_profiles(status,section_name,officer_name);
alter table arise_site.campaign_council_profiles enable row level security;
drop policy if exists "Public read published council profiles" on arise_site.campaign_council_profiles;
create policy "Public read published council profiles" on arise_site.campaign_council_profiles for select to anon,authenticated using(status='published');
drop policy if exists "Admins manage council profiles" on arise_site.campaign_council_profiles;
create policy "Admins manage council profiles" on arise_site.campaign_council_profiles for all to authenticated using((select arise_site.is_admin())) with check((select arise_site.is_admin()));
grant usage on schema arise_site to anon,authenticated;
grant select on arise_site.campaign_council_profiles to anon,authenticated;
grant insert,update,delete on arise_site.campaign_council_profiles to authenticated;
commit;
