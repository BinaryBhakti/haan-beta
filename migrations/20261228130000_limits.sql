-- The daily limit counted the time the phone claimed, so results dated last week were never counted. It now counts
-- when they arrived. And nobody can fill the small free database: near its limit, replays are dropped and new plans wait.
alter table private.sessions add column received timestamptz not null default now();
create index sessions_received_idx on private.sessions (plan_id, received);

create function private.nearly_full() returns boolean language sql stable set search_path = ''
  as $$ select pg_catalog.pg_database_size(pg_catalog.current_database()) > 800000000 $$;
revoke execute on function private.nearly_full() from public, anon, authenticated;

create or replace function public.create_plan(p_family text, p_parent text, p_body jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(p_family, '') !~ '^[0-9a-f]{64}$' or coalesce(p_parent, '') !~ '^[0-9a-f]{64}$' or p_family = p_parent then raise exception 'invalid_token'; end if;
  perform private.check_plan(p_body);
  -- shortcut: one global hourly cap, so a flood blocks new plans too; add per-IP limits if that happens
  if (select count(*) from private.plans where created_at > now() - interval '1 hour') >= 300 or private.nearly_full() then raise exception 'busy'; end if;
  insert into private.plans (family_hash, parent_hash, body) values (private.sha(p_family), private.sha(p_parent), p_body);
end $$;

create or replace function public.save_session(p_parent text, p_id uuid, p_at timestamptz, p_body jsonb, p_replay jsonb default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v uuid := private.parent(p_parent);
begin
  if p_id is null or p_at is null or p_at > now() + interval '10 minutes' or p_at < now() - interval '14 days' then raise exception 'invalid_time'; end if;
  if jsonb_typeof(p_body) is distinct from 'object' or octet_length(p_body::text) > 4000
     or coalesce(p_body ->> 'stop', '') not in ('done', 'early', 'pain') or coalesce(p_body ->> 'day', '') !~ '^\d{4}-\d\d-\d\d$'
     or coalesce(length(p_body ->> 'name'), 0) not between 1 and 60
     or jsonb_typeof(p_body -> 'n') is distinct from 'number' or jsonb_typeof(p_body -> 'target') is distinct from 'number'
     or octet_length(coalesce(p_replay::text, '')) > 80000 then raise exception 'invalid_session'; end if;
  if (select count(*) from private.sessions where plan_id = v and received > now() - interval '1 day') >= 60 then raise exception 'limit_reached'; end if;
  insert into private.sessions (id, plan_id, at, body, replay)
    values (p_id, v, p_at, p_body, case when private.nearly_full() then null else nullif(p_replay, 'null'::jsonb) end) on conflict (id) do nothing;
  -- Replays are the big part, so only the last week keeps them. History goes after 400 days.
  update private.sessions set replay = null where plan_id = v and replay is not null and at < now() - interval '7 days';
  delete from private.sessions where plan_id = v and at < now() - interval '400 days';
end $$;
