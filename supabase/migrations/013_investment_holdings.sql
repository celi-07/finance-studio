begin;

-- Assets inside an investment account, with the last price found for each.
-- Undo everything here with supabase/rollbacks/013_investment_holdings.sql.
create table public.investment_holdings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  account_id uuid not null,
  kind text not null check (kind in ('crypto', 'security', 'cash', 'custom')),
  symbol text not null check (char_length(symbol) between 1 and 25),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  -- Text keeps every decimal of a coin amount. JSON numbers would round it.
  quantity text not null check (quantity ~ '^[0-9]{1,15}([.][0-9]{1,18})?$' and quantity::numeric > 0),
  cost_minor bigint check (cost_minor between 0 and 9007199254740991),
  price text check (price ~ '^[0-9]{1,18}([.][0-9]{1,20})?$' and price::numeric > 0),
  price_currency text check (price_currency ~ '^[A-Z]{3}$'),
  rate text check (rate ~ '^[0-9]{1,18}([.][0-9]{1,20})?$' and rate::numeric > 0),
  priced_at timestamptz,
  price_source text check (price_source in ('yahoo', 'manual')),
  updated_on date not null default (now() at time zone 'Asia/Jakarta')::date,
  unique (user_id, account_id, kind, symbol),
  check (num_nonnulls(price, price_currency, rate, priced_at, price_source) in (0, 5)),
  foreign key (user_id, account_id) references public.accounts (user_id, id) on delete cascade
);

alter table public.investment_holdings enable row level security;
revoke all on public.investment_holdings from public, anon, authenticated;
grant select, insert, update, delete on public.investment_holdings to authenticated;
create policy investment_holdings_owner on public.investment_holdings for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy email_verified_session on public.investment_holdings as restrictive for all to authenticated
  using ((select public.ledger_email_verified())) with check ((select public.ledger_email_verified()));

create function public.ledger_check_holding() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.account_id is distinct from old.account_id then
    raise exception 'Keep the holding in its original account.';
  end if;
  if not exists (select 1 from public.accounts a where a.user_id = new.user_id and a.id = new.account_id and a.kind = 'investment' and not a.archived) then
    raise exception 'Choose an active investment account.';
  end if;
  return new;
end;
$$;
create trigger holding_before_write before insert or update on public.investment_holdings
  for each row execute function public.ledger_check_holding();
revoke execute on function public.ledger_check_holding() from public, anon, authenticated;

-- Mark the values that came from holdings, and keep any value they replaced, so both can be undone.
alter table public.investment_valuations
  add column source text check (source = 'holdings'),
  add column replaced_minor bigint check (replaced_minor between 0 and 9007199254740991);

commit;
