-- Run once on the Mina Portfolio project. Separate from visitor names and site-wide counts.
begin;
create table portfolio_private.selections (
  ref text primary key check (ref ~ '^[0-9a-f]{64}$'),
  packet text not null check (char_length(packet) between 40 and 1500 and packet ~ '^[A-Za-z0-9_-]+)
);
create table portfolio_private.selection_totals (
  ref text not null references portfolio_private.selections (ref),
  day date not null,
  event text not null check (event in ('view','study','case','github','resume','contact','workbench')),
  total bigint not null default 1 check (total > 0),
  primary key (ref, day, event)
);
create table portfolio_private.selection_budget (
  singleton boolean primary key default true check (singleton),
  bucket timestamptz not null, used integer not null check (used between 1 and 600)
);
alter table portfolio_private.selections enable row level security;
alter table portfolio_private.selection_totals enable row level security;
alter table portfolio_private.selection_budget enable row level security;
revoke all on portfolio_private.selections, portfolio_private.selection_totals, portfolio_private.selection_budget from public, anon, authenticated;
grant usage on schema portfolio_private to service_role;
grant select,insert on portfolio_private.selections to service_role;
grant select,insert,update on portfolio_private.selection_totals, portfolio_private.selection_budget to service_role;

create function public.portfolio_put(p_ref text, p_packet text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  insert into portfolio_private.selections(ref, packet) values (p_ref, p_packet)
    on conflict (ref) do nothing;
  return exists (select 1 from portfolio_private.selections where ref = p_ref and packet = p_packet);
end $$;

create function public.portfolio_get(p_ref text)
returns text language sql stable security invoker set search_path = '' as $$
  select packet from portfolio_private.selections where ref = p_ref;
$$;

create function public.portfolio_count(p_ref text,p_event text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (select 1 from portfolio_private.selections where ref = p_ref) then return false; end if;
  insert into portfolio_private.selection_budget as b(bucket, used)
    values (date_trunc('minute', statement_timestamp()), 1)
    on conflict (singleton) do update
      set bucket = greatest(b.bucket, excluded.bucket),
          used = case when excluded.bucket > b.bucket then 1 else b.used + 1 end
      where excluded.bucket > b.bucket or b.used < 600;
  if not found then return false; end if;
  insert into portfolio_private.selection_totals as t(ref,day,event)
    values (p_ref, (now() at time zone 'UTC')::date, p_event)
    on conflict (ref,day,event) do update set total = t.total + 1;
  return true;
end $$;

create function public.portfolio_report(p_refs text[])
returns table(ref text, day date, event text, total bigint)
language sql stable security invoker set search_path = '' as $$
  select t.ref, t.day, t.event, t.total
  from portfolio_private.selection_totals t
  where t.ref = any(p_refs) and cardinality(p_refs) between 1 and 40
  order by t.ref, t.day, t.event;
$$;
revoke execute on function public.portfolio_put(text,text), public.portfolio_get(text), public.portfolio_count(text,text), public.portfolio_report(text[]) from public, anon, authenticated;
grant execute on function public.portfolio_put(text,text), public.portfolio_get(text), public.portfolio_count(text,text), public.portfolio_report(text[]) to service_role;
create policy selections_backend on portfolio_private.selections for all to service_role using (true) with check (true);
create policy selection_totals_backend on portfolio_private.selection_totals for all to service_role using (true) with check (true);
create policy selection_budget_backend on portfolio_private.selection_budget for all to service_role using (true) with check (true);
commit;
)
);
create table portfolio_private.selection_totals (
  ref text not null references portfolio_private.selections (ref),
  day date not null,
  event text not null check (event in ('view','study','case','github','resume','contact','workbench')),
  total bigint not null default 1 check (total > 0),
  primary key (ref, day, event)
);
create table portfolio_private.selection_budget (
  singleton boolean primary key default true check (singleton),
  bucket timestamptz not null, used integer not null check (used between 1 and 600)
);
alter table portfolio_private.selections enable row level security;
alter table portfolio_private.selection_totals enable row level security;
alter table portfolio_private.selection_budget enable row level security;
revoke all on portfolio_private.selections, portfolio_private.selection_totals, portfolio_private.selection_budget from public, anon, authenticated;
grant usage on schema portfolio_private to service_role;
grant select,insert on portfolio_private.selections to service_role;
grant select,insert,update on portfolio_private.selection_totals, portfolio_private.selection_budget to service_role;

create function public.portfolio_put(p_ref text, p_packet text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  insert into portfolio_private.selections(ref, packet) values (p_ref, p_packet)
    on conflict (ref) do nothing;
  return exists (select 1 from portfolio_private.selections where ref = p_ref and packet = p_packet);
end $$;

create function public.portfolio_get(p_ref text)
returns text language sql stable security invoker set search_path = '' as $$
  select packet from portfolio_private.selections where ref = p_ref;
$$;

create function public.portfolio_count(p_ref text,p_event text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (select 1 from portfolio_private.selections where ref = p_ref) then return false; end if;
  insert into portfolio_private.selection_budget as b(bucket, used)
    values (date_trunc('minute', statement_timestamp()), 1)
    on conflict (singleton) do update
      set bucket = greatest(b.bucket, excluded.bucket),
          used = case when excluded.bucket > b.bucket then 1 else b.used + 1 end
      where excluded.bucket > b.bucket or b.used < 600;
  if not found then return false; end if;
  insert into portfolio_private.selection_totals as t(ref,day,event)
    values (p_ref, (now() at time zone 'UTC')::date, p_event)
    on conflict (ref,day,event) do update set total = t.total + 1;
  return true;
end $$;

create function public.portfolio_report(p_refs text[])
returns table(ref text, day date, event text, total bigint)
language sql stable security invoker set search_path = '' as $$
  select t.ref, t.day, t.event, t.total
  from portfolio_private.selection_totals t
  where t.ref = any(p_refs) and cardinality(p_refs) between 1 and 40
  order by t.ref, t.day, t.event;
$$;
revoke execute on function public.portfolio_put(text,text), public.portfolio_get(text), public.portfolio_count(text,text), public.portfolio_report(text[]) from public, anon, authenticated;
grant execute on function public.portfolio_put(text,text), public.portfolio_get(text), public.portfolio_count(text,text), public.portfolio_report(text[]) to service_role;
create policy selections_backend on portfolio_private.selections for all to service_role using (true) with check (true);
create policy selection_totals_backend on portfolio_private.selection_totals for all to service_role using (true) with check (true);
create policy selection_budget_backend on portfolio_private.selection_budget for all to service_role using (true) with check (true);
commit;
