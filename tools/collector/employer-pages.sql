-- Run once on the Mina Portfolio project, after selections.sql.
-- Widens packets for employer pages, lets the owner correct or close a page,
-- and stores the encrypted résumé sent with an application. Issued links are untouched.
begin;
alter table portfolio_private.selections drop constraint selections_packet_check;
alter table portfolio_private.selections add constraint selections_packet_check
  check (char_length(packet) between 40 and 8000 and packet ~ '^[A-Za-z0-9_-]+$');
alter table portfolio_private.selections add column closed boolean not null default false;

-- Files arrive before their page, so a page never opens without its résumé.
-- They cannot be read until that page exists and is open.
create table portfolio_private.selection_files (
  ref text not null check (ref ~ '^[0-9a-f]{64}$'),
  kind text not null check (kind in ('resume','preview')),
  data text not null check (char_length(data) between 40 and 400000 and data ~ '^[A-Za-z0-9_-]+$'),
  primary key (ref, kind)
);
alter table portfolio_private.selection_files enable row level security;
revoke all on portfolio_private.selection_files from public, anon, authenticated;
grant select,insert,update on portfolio_private.selection_files to service_role;
grant update (packet, closed) on portfolio_private.selections to service_role;
create policy selection_files_backend on portfolio_private.selection_files for all to service_role using (true) with check (true);

-- Same signatures and grants as before. A closed page no longer opens or counts.
create or replace function public.portfolio_get(p_ref text)
returns text language sql stable security invoker set search_path = '' as $$
  select packet from portfolio_private.selections where ref = p_ref and not closed;
$$;

create or replace function public.portfolio_count(p_ref text,p_event text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (select 1 from portfolio_private.selections where ref = p_ref and not closed) then return false; end if;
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

-- Correct a page under the same link. This also reopens a closed page.
create function public.portfolio_replace(p_ref text, p_packet text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  update portfolio_private.selections set packet = p_packet, closed = false where ref = p_ref;
  return found;
end $$;

create function public.portfolio_close(p_ref text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  update portfolio_private.selections set closed = true where ref = p_ref;
  return found;
end $$;

create function public.portfolio_putfile(p_ref text, p_kind text, p_data text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  insert into portfolio_private.selection_files as f(ref, kind, data) values (p_ref, p_kind, p_data)
    on conflict (ref, kind) do update set data = excluded.data;
  return true;
end $$;

create function public.portfolio_file(p_ref text, p_kind text)
returns text language sql stable security invoker set search_path = '' as $$
  select f.data from portfolio_private.selection_files f
  join portfolio_private.selections s on s.ref = f.ref
  where f.ref = p_ref and f.kind = p_kind and not s.closed;
$$;

revoke execute on function public.portfolio_replace(text,text), public.portfolio_close(text), public.portfolio_putfile(text,text,text), public.portfolio_file(text,text) from public, anon, authenticated;
grant execute on function public.portfolio_replace(text,text), public.portfolio_close(text), public.portfolio_putfile(text,text,text), public.portfolio_file(text,text) to service_role;
commit;
