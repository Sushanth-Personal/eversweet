create table if not exists public.pricing_settings (
  id boolean primary key default true check (id),
  regular_rate numeric(12,2) check (regular_rate >= 0),
  premium_rate numeric(12,2) check (premium_rate >= 0),
  box_rates jsonb not null default '{}'::jsonb
);

alter table public.pricing_settings enable row level security;
grant select, insert, update on public.pricing_settings to service_role;

insert into public.pricing_settings (id)
values (true)
on conflict (id) do nothing;

create or replace function public.apply_category_rate()
returns trigger
language plpgsql
as $$
declare
  category_rate numeric;
begin
  select case when new.is_premium is true
              then premium_rate
              else regular_rate
         end
    into category_rate
    from public.pricing_settings
    where id = true;

  if category_rate is not null then
    new.price := category_rate;
  end if;

  return new;
end;
$$;

drop trigger if exists product_category_rate on public.products;

create trigger product_category_rate
before insert or update of is_premium, price
on public.products
for each row execute function public.apply_category_rate();

create or replace function public.save_pricing_settings(
  p_regular numeric,
  p_premium numeric,
  p_box_rates jsonb
)
returns void
language plpgsql
as $$
begin
  insert into public.pricing_settings
    (id, regular_rate, premium_rate, box_rates)
  values
    (true, p_regular, p_premium, p_box_rates)
  on conflict (id) do update set
    regular_rate = excluded.regular_rate,
    premium_rate = excluded.premium_rate,
    box_rates = excluded.box_rates;

  update public.products
  set price = case
    when is_premium is true then p_premium
    else p_regular
  end
  where
    (is_premium is true and p_premium is not null)
    or (is_premium is not true and p_regular is not null);
end;
$$;

revoke all on function public.save_pricing_settings(numeric,numeric,jsonb)
from public, anon, authenticated;

grant execute on function public.save_pricing_settings(numeric,numeric,jsonb)
to service_role;

notify pgrst, 'reload schema';
