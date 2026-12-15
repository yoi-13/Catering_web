-- Optional V2 reporting tables. Test against a staging copy first.
-- Keep revision-checked aggregate writes compatible with the V1.5 rollback.
begin;
create table if not exists public.gather_orders (
  id text primary key, service_day date not null, status text not null,
  guests integer not null, total_sen bigint not null, detail jsonb not null
);
create index if not exists gather_service_day on public.gather_orders(service_day,status);
create table if not exists public.gather_entries (
  id text primary key, order_id text, transaction_day date not null,
  kind text not null, amount_sen bigint not null, detail jsonb not null
);
create index if not exists gather_transaction_day on public.gather_entries(transaction_day,order_id);
create table if not exists public.gather_snapshots (
  revision integer primary key, saved_at timestamptz not null default now(), data jsonb not null
);
alter table public.gather_orders enable row level security;
alter table public.gather_entries enable row level security;
alter table public.gather_snapshots enable row level security;
revoke all on public.gather_orders, public.gather_entries, public.gather_snapshots from public,anon,authenticated;
grant select,insert,update,delete on public.gather_orders, public.gather_entries, public.gather_snapshots to service_role;
create or replace function public.gather_project() returns trigger
language plpgsql security invoker set search_path=public as $$
begin
 if old.data is not null then
   insert into gather_snapshots(revision,data) values(old.revision,old.data) on conflict do nothing;
   delete from gather_snapshots where revision < new.revision-30;
 end if;
 insert into gather_orders(id,service_day,status,guests,total_sen,detail)
 select o->>'id',(o->>'date')::date,o->>'status',(o->>'pax')::integer,(o->>'total')::bigint,o
 from jsonb_array_elements(new.data->'orders') o
 on conflict(id) do update set service_day=excluded.service_day,status=excluded.status,guests=excluded.guests,total_sen=excluded.total_sen,detail=excluded.detail
 where gather_orders.detail is distinct from excluded.detail;
 delete from gather_orders g where not exists(select 1 from jsonb_array_elements(new.data->'orders') o where o->>'id'=g.id);
 insert into gather_entries(id,order_id,transaction_day,kind,amount_sen,detail)
 select e->>'id',nullif(e->>'orderId',''),(e->>'date')::date,e->>'kind',(e->>'amount')::bigint,e
 from jsonb_array_elements(new.data->'entries') e
 on conflict(id) do update set order_id=excluded.order_id,transaction_day=excluded.transaction_day,kind=excluded.kind,amount_sen=excluded.amount_sen,detail=excluded.detail
 where gather_entries.detail is distinct from excluded.detail;
 delete from gather_entries g where not exists(select 1 from jsonb_array_elements(new.data->'entries') e where e->>'id'=g.id);
 return new;
end; $$;
revoke all on function public.gather_project() from public,anon,authenticated;
drop trigger if exists gather_projection on public.catering_state;
create trigger gather_projection after update of data on public.catering_state
 for each row execute function public.gather_project();
update public.catering_state set data=data where id=1 and data is not null;
commit;