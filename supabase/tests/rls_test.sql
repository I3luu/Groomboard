-- Shop isolation tests. Run after auth_stub.sql and the migrations:
--   psql -v ON_ERROR_STOP=1 -f rls_test.sql
-- Each check raises an exception on failure.
insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a', 'owner-a@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'other@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'desk@example.com');

create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;

set role authenticated;

-- Owner A creates two shops, the other owner creates one.
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into ids values ('shopA1', public.create_shop('Owner A North'));
insert into ids values ('shopA2', public.create_shop('Owner A South'));
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
insert into ids values ('shopB', public.create_shop('Other Salon'));

do $$ begin
  if (select count(*) from public.shops) <> 1 then raise exception 'B should see 1 shop'; end if;
  if (select count(*) from public.service_codes) <> 59 then raise exception 'B should see 59 codes, got %', (select count(*) from public.service_codes); end if;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$ begin
  if (select count(*) from public.shops) <> 2 then raise exception 'Owner A should see their 2 shops'; end if;
  if (select count(*) from public.service_codes) <> 118 then raise exception 'Owner A should see 118 codes'; end if;
end $$;

-- Owner A sets up shop A1.
insert into public.employees (shop_id, name) select v, 'Livia' from ids where k = 'shopA1';
insert into ids select 'livia', id from public.employees where name = 'Livia';
insert into public.appointments (shop_id, day, pet_name)
  select v, '2026-12-29', 'Biscuit' from ids where k = 'shopA1';
insert into ids select 'appt', id from public.appointments where pet_name = 'Biscuit';
insert into public.appointment_services (shop_id, appointment_id, service_code_id)
  select (select v from ids where k = 'shopA1'), (select v from ids where k = 'appt'), id
  from public.service_codes where code = 'r3' and shop_id = (select v from ids where k = 'shopA1');
do $$ begin
  if (select scissor from public.appointment_services) <> 1.5 then raise exception 'snapshot failed'; end if;
  if (select code from public.appointment_services) <> 'r3' then raise exception 'snapshot code failed'; end if;
end $$;
insert into public.step_signoffs (shop_id, appointment_id, step, employee_id)
  select (select v from ids where k = 'shopA1'), (select v from ids where k = 'appt'), 'bath', (select v from ids where k = 'livia');

-- Editing the code later leaves the appointment's credits alone.
update public.service_codes set scissor = 9 where code = 'r3' and shop_id = (select v from ids where k = 'shopA1');
do $$ begin
  if (select scissor from public.appointment_services) <> 1.5 then raise exception 'history rewritten'; end if;
end $$;

-- Owner A cannot use another shop's employee in their shop (cross-shop reference).
do $$ begin
  begin
    insert into public.step_signoffs (shop_id, appointment_id, step, employee_id)
      select (select v from ids where k = 'shopA2'), (select v from ids where k = 'appt'), 'dry', (select v from ids where k = 'livia');
    raise exception 'cross-shop signoff was allowed';
  exception when foreign_key_violation then null;
  end;
end $$;

-- The other owner sees none of it and cannot write into owner A's shop.
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  if (select count(*) from public.appointments) <> 0 then raise exception 'leak: appointments'; end if;
  if (select count(*) from public.employees) <> 0 then raise exception 'leak: employees'; end if;
  if (select count(*) from public.step_signoffs) <> 0 then raise exception 'leak: signoffs'; end if;
  if (select count(*) from public.appointment_services) <> 0 then raise exception 'leak: services'; end if;
  if (select count(*) from public.shop_members) <> 1 then raise exception 'leak: members'; end if;
  if (select count(*) from public.list_shop_members((select v from ids where k = 'shopA1'))) <> 0 then raise exception 'leak: member emails'; end if;
  begin
    insert into public.appointments (shop_id, day, pet_name) select v, '2026-12-29', 'Intruder' from ids where k = 'shopA1';
    raise exception 'B wrote into A';
  exception when insufficient_privilege then null;
  end;
  update public.service_codes set bath = 99 where shop_id = (select v from ids where k = 'shopA1');
  if found then raise exception 'B updated A codes'; end if;
  begin
    perform public.add_shop_member((select v from ids where k = 'shopA1'), 'other@example.com', 'owner');
    raise exception 'B added itself to A';
  exception when raise_exception then
    if sqlerrm not like 'Only the shop owner%' then raise; end if;
  end;
end $$;

-- Owner A adds the front desk as staff on A1. Staff can run the board but not edit prices.
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$ begin
  if public.add_shop_member((select v from ids where k = 'shopA1'), 'DESK@example.com', 'staff') <> 'added' then raise exception 'add member failed'; end if;
  if public.add_shop_member((select v from ids where k = 'shopA1'), 'nobody@example.com', 'staff') <> 'no_account' then raise exception 'missing account not reported'; end if;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
do $$ begin
  if (select count(*) from public.shops) <> 1 then raise exception 'desk should see 1 shop'; end if;
  if (select count(*) from public.appointments) <> 1 then raise exception 'desk should see the board'; end if;
  update public.service_codes set bath = 99;
  if found then raise exception 'staff edited prices'; end if;
  insert into public.shop_tasks (shop_id, day, name, employee_id)
    select (select v from ids where k = 'shopA1'), '2026-12-29', 'poop trash', (select v from ids where k = 'livia');
end $$;

reset role;
\echo 'ALL RLS TESTS PASSED'
