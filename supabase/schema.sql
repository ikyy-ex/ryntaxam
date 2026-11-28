
-- Tabel pengaturan aplikasi
create table if not exists public.app_settings (
  id integer primary key check (id = 1),
  locked boolean not null default false,
  daily_quota integer not null default 100 check (daily_quota >= 0),
  updated_at timestamptz not null default now()
);

insert into public.app_settings (id, locked, daily_quota)
values (1, false, 100)
on conflict (id) do nothing;

-- Tabel penggunaan harian
create table if not exists public.daily_usage (
  id bigint generated always as identity primary key,
  usage_date date not null,
  email text not null,
  ip_hash text not null,
  created_at timestamptz not null default now(),
  unique (usage_date, email),
  unique (usage_date, ip_hash)
);

-- Pengamanan database
alter table public.app_settings enable row level security;
alter table public.daily_usage enable row level security;

-- Fungsi pencatatan aktivasi harian
create or replace function public.ryntaxam_claim_daily_usage(
  p_email text,
  p_ip_hash text,
  p_usage_date date
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_locked boolean;
  v_quota integer;
  v_count integer;
begin
  perform pg_advisory_xact_lock(hashtext('ryntaxam_daily_quota'));

  select locked, daily_quota into v_locked, v_quota
  from public.app_settings where id = 1;

  if coalesce(v_locked, false) then return 'LOCKED'; end if;

  if exists (
    select 1 from public.daily_usage
    where usage_date = p_usage_date
    and (email = lower(p_email) or ip_hash = p_ip_hash)
  ) then return 'USED'; end if;

  select count(*) into v_count
  from public.daily_usage where usage_date = p_usage_date;

  if v_count >= coalesce(v_quota, 100) then
    return 'QUOTA_EXCEEDED';
  end if;

  insert into public.daily_usage (usage_date, email, ip_hash)
  values (p_usage_date, lower(p_email), p_ip_hash);

  return 'OK';
end;
$$;

revoke all on function public.ryntaxam_claim_daily_usage(text,text,date)
from public, anon, authenticated;

grant execute on function public.ryntaxam_claim_daily_usage(text,text,date)
to service_role;
