begin;
create table public.visitor_book (
  signed_at timestamptz not null default now(),
  first_name text not null check (char_length(first_name) between 1 and 32),
  entry_id uuid primary key
);
create index visitor_book_signed_at_idx on public.visitor_book (signed_at desc);
create table public.portfolio_counts (
  day date not null, event text not null, value text not null,
  count bigint not null default 1, primary key (day,event,value)
);
alter table public.visitor_book enable row level security;
alter table public.portfolio_counts enable row level security;
revoke all on public.visitor_book, public.portfolio_counts from public, anon, authenticated;
grant select,insert on public.visitor_book to service_role;
grant select,insert,update on public.portfolio_counts to service_role;
create policy "Only the collector service" on public.visitor_book for all to service_role using (true) with check (true);
create policy "Only the collector service" on public.portfolio_counts for all to service_role using (true) with check (true);

create function public.sign_visitor_book(first_name text, entry_id uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(723184);
  if (select count(*) from public.visitor_book where signed_at > now()-interval '1 minute') >= 20
    then return false;
  end if;
  insert into public.visitor_book(first_name,entry_id) values ($1,$2) on conflict do nothing;
  return true;
end $$;
-- One shared write budget. No address, browser ID, name or event history.
create schema portfolio_private;
revoke all on schema portfolio_private from public, anon, authenticated;
grant usage on schema portfolio_private to service_role;
create table portfolio_private.metrics_budget (
  singleton boolean primary key default true check (singleton),
  bucket timestamptz not null,
  used integer not null check (used between 1 and 600)
);
revoke all on portfolio_private.metrics_budget from public, anon, authenticated;
grant select,insert,update on portfolio_private.metrics_budget to service_role;
alter table portfolio_private.metrics_budget enable row level security;
create policy collector_budget on portfolio_private.metrics_budget for all to service_role using (true) with check (true);

create or replace function public.count_portfolio_event(event text,value text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  insert into portfolio_private.metrics_budget as b(bucket,used)
    values (date_trunc('minute',statement_timestamp()),1)
    on conflict (singleton) do update
      set bucket = greatest(b.bucket,excluded.bucket),
          used = case when excluded.bucket > b.bucket then 1 else b.used+1 end
      where excluded.bucket > b.bucket or b.used < 600;
  if not found then return false; end if;
  insert into public.portfolio_counts as c(day,event,value)
  values ((now() at time zone 'UTC')::date,$1,$2)
  on conflict on constraint portfolio_counts_pkey do update set count=c.count+1;
  return true;
end $$;
revoke execute on function public.sign_visitor_book(text,uuid), public.count_portfolio_event(text,text) from public, anon, authenticated;
grant execute on function public.sign_visitor_book(text,uuid), public.count_portfolio_event(text,text) to service_role;
commit;
