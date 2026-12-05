-- Grooming credits: initial schema
-- Every shop-owned row carries shop_id. Row-level security limits each signed-in
-- user to the shops they belong to (shop_members). Composite foreign keys
-- (id, shop_id) stop a row in one shop from pointing at a row in another.

create extension if not exists pgcrypto;

create type public.step_kind as enum ('precut', 'bath', 'dry', 'clipper', 'scissor');
create type public.shop_role as enum ('owner', 'manager', 'staff');

-- ---------------------------------------------------------------- shops
create table public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  location text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.shop_members (
  shop_id uuid not null references public.shops (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.shop_role not null default 'staff',
  created_at timestamptz not null default now(),
  primary key (shop_id, user_id)
);
create index shop_members_user_idx on public.shop_members (user_id);

-- Helpers used by policies. SECURITY DEFINER so they can read shop_members
-- without recursing through its own policies.
create function public.is_shop_member(p_shop uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.shop_members m
    where m.shop_id = p_shop and m.user_id = (select auth.uid())
  );
$$;

create function public.has_shop_role(p_shop uuid, p_roles public.shop_role[])
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.shop_members m
    where m.shop_id = p_shop and m.user_id = (select auth.uid()) and m.role = any (p_roles)
  );
$$;

-- ------------------------------------------------------------ employees
create table public.employees (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  position text,
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (id, shop_id)
);
create unique index employees_shop_name_idx on public.employees (shop_id, lower(name));

-- -------------------------------------------------------- service codes
-- Template copied into every new shop.
create table public.default_service_codes (
  code text primary key,
  family text not null,
  label text,
  is_addon boolean not null default false,
  precut numeric(6, 2) not null default 0,
  bath numeric(6, 2) not null default 0,
  dry numeric(6, 2) not null default 0,
  clipper numeric(6, 2) not null default 0,
  scissor numeric(6, 2) not null default 0,
  sort_order int not null default 0
);

create table public.service_codes (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  code text not null check (length(trim(code)) > 0),
  family text not null default 'Other',
  label text,
  is_addon boolean not null default false,
  precut numeric(6, 2) not null default 0 check (precut >= 0),
  bath numeric(6, 2) not null default 0 check (bath >= 0),
  dry numeric(6, 2) not null default 0 check (dry >= 0),
  clipper numeric(6, 2) not null default 0 check (clipper >= 0),
  scissor numeric(6, 2) not null default 0 check (scissor >= 0),
  total numeric(7, 2) generated always as (precut + bath + dry + clipper + scissor) stored,
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (id, shop_id)
);
create unique index service_codes_shop_code_idx on public.service_codes (shop_id, lower(code));

-- ---------------------------------------------------------- appointments
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  day date not null,
  time_in time,
  time_out time,
  pet_name text not null check (length(trim(pet_name)) > 0),
  lead_employee_id uuid,
  notes text,
  arrived_at timestamptz,
  picked_up_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, shop_id),
  foreign key (lead_employee_id, shop_id)
    references public.employees (id, shop_id) on delete set null (lead_employee_id)
);
create index appointments_shop_day_idx on public.appointments (shop_id, day);

-- One row per code on an appointment. Credits are copied from the code when
-- the row is added, so editing a code later does not rewrite past days.
create table public.appointment_services (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null,
  appointment_id uuid not null,
  service_code_id uuid,
  code text not null default '',
  precut numeric(6, 2) not null default 0,
  bath numeric(6, 2) not null default 0,
  dry numeric(6, 2) not null default 0,
  clipper numeric(6, 2) not null default 0,
  scissor numeric(6, 2) not null default 0,
  created_at timestamptz not null default now(),
  foreign key (appointment_id, shop_id)
    references public.appointments (id, shop_id) on delete cascade,
  foreign key (service_code_id, shop_id)
    references public.service_codes (id, shop_id) on delete set null (service_code_id)
);
create index appointment_services_appt_idx on public.appointment_services (appointment_id);
create index appointment_services_shop_idx on public.appointment_services (shop_id);

create function public.snapshot_service_credits()
returns trigger language plpgsql set search_path = ''
as $$
declare c public.service_codes;
begin
  if new.service_code_id is not null then
    select * into c from public.service_codes
      where id = new.service_code_id and shop_id = new.shop_id;
    if found then
      new.code := c.code;
      new.precut := c.precut;
      new.bath := c.bath;
      new.dry := c.dry;
      new.clipper := c.clipper;
      new.scissor := c.scissor;
    end if;
  end if;
  return new;
end;
$$;
create trigger appointment_services_snapshot
  before insert on public.appointment_services
  for each row execute function public.snapshot_service_credits();

-- Who did each step of each appointment.
create table public.step_signoffs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null,
  appointment_id uuid not null,
  step public.step_kind not null,
  employee_id uuid not null,
  signed_at timestamptz not null default now(),
  unique (appointment_id, step),
  foreign key (appointment_id, shop_id)
    references public.appointments (id, shop_id) on delete cascade,
  foreign key (employee_id, shop_id)
    references public.employees (id, shop_id) on delete cascade
);
create index step_signoffs_shop_idx on public.step_signoffs (shop_id);

-- Cleaning and other non-grooming jobs that earn credits.
create table public.shop_tasks (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  day date not null,
  name text not null check (length(trim(name)) > 0),
  credits numeric(6, 2) not null default 0.5 check (credits >= 0),
  employee_id uuid,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (employee_id, shop_id)
    references public.employees (id, shop_id) on delete set null (employee_id)
);
create index shop_tasks_shop_day_idx on public.shop_tasks (shop_id, day);

-- ------------------------------------------------------------------ RLS
alter table public.shops enable row level security;
alter table public.shop_members enable row level security;
alter table public.employees enable row level security;
alter table public.default_service_codes enable row level security;
alter table public.service_codes enable row level security;
alter table public.appointments enable row level security;
alter table public.appointment_services enable row level security;
alter table public.step_signoffs enable row level security;
alter table public.shop_tasks enable row level security;

-- Shops: members read; owners rename. Created only through create_shop().
create policy shops_select on public.shops for select to authenticated
  using (public.is_shop_member(id));
create policy shops_update on public.shops for update to authenticated
  using (public.has_shop_role(id, array['owner']::public.shop_role[]))
  with check (public.has_shop_role(id, array['owner']::public.shop_role[]));
create policy shops_delete on public.shops for delete to authenticated
  using (public.has_shop_role(id, array['owner']::public.shop_role[]));

-- Members: everyone in a shop sees the member list; owners manage it.
create policy members_select on public.shop_members for select to authenticated
  using (public.is_shop_member(shop_id));
create policy members_update on public.shop_members for update to authenticated
  using (public.has_shop_role(shop_id, array['owner']::public.shop_role[]))
  with check (public.has_shop_role(shop_id, array['owner']::public.shop_role[]));
create policy members_delete on public.shop_members for delete to authenticated
  using (public.has_shop_role(shop_id, array['owner']::public.shop_role[]) and user_id <> (select auth.uid()));

-- Template codes: readable by any signed-in user.
create policy default_codes_select on public.default_service_codes for select to authenticated
  using (true);

-- Staff list and price list: members read; owners and managers edit.
create policy employees_select on public.employees for select to authenticated
  using (public.is_shop_member(shop_id));
create policy employees_write on public.employees for all to authenticated
  using (public.has_shop_role(shop_id, array['owner', 'manager']::public.shop_role[]))
  with check (public.has_shop_role(shop_id, array['owner', 'manager']::public.shop_role[]));

create policy codes_select on public.service_codes for select to authenticated
  using (public.is_shop_member(shop_id));
create policy codes_write on public.service_codes for all to authenticated
  using (public.has_shop_role(shop_id, array['owner', 'manager']::public.shop_role[]))
  with check (public.has_shop_role(shop_id, array['owner', 'manager']::public.shop_role[]));

-- The daily board: any member of the shop can read and write it.
create policy appointments_all on public.appointments for all to authenticated
  using (public.is_shop_member(shop_id)) with check (public.is_shop_member(shop_id));
create policy appointment_services_all on public.appointment_services for all to authenticated
  using (public.is_shop_member(shop_id)) with check (public.is_shop_member(shop_id));
create policy step_signoffs_all on public.step_signoffs for all to authenticated
  using (public.is_shop_member(shop_id)) with check (public.is_shop_member(shop_id));
create policy shop_tasks_all on public.shop_tasks for all to authenticated
  using (public.is_shop_member(shop_id)) with check (public.is_shop_member(shop_id));

revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- ------------------------------------------------------------ functions
-- Create a shop, make the caller its owner, and copy the default price list.
create function public.create_shop(p_name text, p_location text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_shop uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  insert into public.shops (name, location, created_by)
    values (trim(p_name), nullif(trim(coalesce(p_location, '')), ''), auth.uid())
    returning id into v_shop;
  insert into public.shop_members (shop_id, user_id, role) values (v_shop, auth.uid(), 'owner');
  insert into public.service_codes
    (shop_id, code, family, label, is_addon, precut, bath, dry, clipper, scissor, sort_order)
    select v_shop, code, family, label, is_addon, precut, bath, dry, clipper, scissor, sort_order
    from public.default_service_codes;
  return v_shop;
end;
$$;

-- Give an existing account access to a shop. Only the shop's owner can.
create function public.add_shop_member(p_shop uuid, p_email text, p_role public.shop_role default 'staff')
returns text language plpgsql security definer set search_path = ''
as $$
declare v_user uuid;
begin
  if not public.has_shop_role(p_shop, array['owner']::public.shop_role[]) then
    raise exception 'Only the shop owner can add people';
  end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then
    return 'no_account';
  end if;
  insert into public.shop_members (shop_id, user_id, role) values (p_shop, v_user, p_role)
    on conflict (shop_id, user_id) do update set role = excluded.role;
  return 'added';
end;
$$;

-- Member list with emails, for the shop settings screen.
create function public.list_shop_members(p_shop uuid)
returns table (user_id uuid, email text, role public.shop_role)
language sql stable security definer set search_path = ''
as $$
  select m.user_id, u.email::text, m.role
  from public.shop_members m join auth.users u on u.id = m.user_id
  where m.shop_id = p_shop and public.is_shop_member(p_shop)
  order by m.created_at;
$$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.create_shop(text, text) to authenticated;
grant execute on function public.add_shop_member(uuid, text, public.shop_role) to authenticated;
grant execute on function public.list_shop_members(uuid) to authenticated;
grant execute on function public.is_shop_member(uuid) to authenticated;
grant execute on function public.has_shop_role(uuid, public.shop_role[]) to authenticated;

-- ------------------------------------------------------------- realtime
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.appointments, public.appointment_services, public.step_signoffs, public.shop_tasks;
  end if;
end;
$$;
