create table if not exists public.available_times (
  city text primary key
    check (city in ('kochi','kozhikode')),
  start_time time not null default '11:00',
  end_time time not null default '19:00',
  check (start_time < end_time)
);

alter table public.available_times enable row level security;

grant select, insert, update, delete
on public.available_times to service_role;

insert into public.available_times (city)
values ('kochi'), ('kozhikode')
on conflict (city) do nothing;

notify pgrst, 'reload schema';
