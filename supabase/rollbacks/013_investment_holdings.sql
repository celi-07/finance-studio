-- Undo 013_investment_holdings.sql. This permanently removes saved holdings and the account values they produced.
-- Values you typed yourself, contributions and withdrawals stay as they were.
begin;
update public.investment_valuations set value_minor = replaced_minor where source = 'holdings' and replaced_minor is not null;
delete from public.investment_valuations where source = 'holdings' and replaced_minor is null;
alter table public.investment_valuations drop column source, drop column replaced_minor;
drop table public.investment_holdings;
drop function public.ledger_check_holding();
commit;
