-- Tables live in `private`, which the Data API does not serve. There are no accounts: a 256-bit link is the
-- credential, so each public function checks it itself. The family's link opens the plan and the history.
-- The parent's link opens the plan and adds to the history, but cannot read the history or change the plan.
create schema private;

create table private.plans (
  id          uuid primary key default gen_random_uuid(),
  family_hash text not null unique,
  parent_hash text not null unique,
  body        jsonb not null,
  created_at  timestamptz not null default now()
);
create index plans_created_idx on private.plans (created_at);

create table private.sessions (
  id      uuid primary key,
  plan_id uuid not null references private.plans (id) on delete cascade,
  at      timestamptz not null,
  body    jsonb not null,
  replay  jsonb
);
create index sessions_plan_idx on private.sessions (plan_id, at desc);

alter table private.plans enable row level security;
alter table private.sessions enable row level security;

create function private.sha(p text) returns text language sql immutable set search_path = ''
  as $$ select encode(sha256(convert_to(p, 'UTF8')), 'hex') $$;

create function private.check_plan(p jsonb) returns void language plpgsql immutable set search_path = '' as $$
begin
  if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text) > 400000
     or jsonb_typeof(p -> 'items') is distinct from 'array' or jsonb_array_length(p -> 'items') not between 1 and 8
     or coalesce(length(p ->> 'name'), 0) not between 1 and 40 or length(coalesce(p ->> 'note', '')) > 300 then
    raise exception 'invalid_plan';
  end if;
end $$;

create function private.family(p_token text) returns uuid language plpgsql stable set search_path = '' as $$
declare v uuid;
begin
  select id into v from private.plans where family_hash = private.sha(p_token);
  if v is null then raise exception 'not_found'; end if;
  return v;
end $$;

create function private.parent(p_token text) returns uuid language plpgsql stable set search_path = '' as $$
declare v uuid;
begin
  select id into v from private.plans where parent_hash = private.sha(p_token);
  if v is null then raise exception 'not_found'; end if;
  return v;
end $$;

create function public.create_plan(p_family text, p_parent text, p_body jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(p_family, '') !~ '^[0-9a-f]{64}$' or coalesce(p_parent, '') !~ '^[0-9a-f]{64}$' or p_family = p_parent then raise exception 'invalid_token'; end if;
  perform private.check_plan(p_body);
  -- shortcut: one global hourly cap, so a flood blocks new plans too; add per-IP limits if that happens
  if (select count(*) from private.plans where created_at > now() - interval '1 hour') >= 300 then raise exception 'busy'; end if;
  insert into private.plans (family_hash, parent_hash, body) values (private.sha(p_family), private.sha(p_parent), p_body);
end $$;

create function public.update_plan(p_family text, p_body jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare v uuid := private.family(p_family);
begin
  perform private.check_plan(p_body);
  update private.plans set body = p_body where id = v;
end $$;

create function public.get_plan(p_parent text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid := private.parent(p_parent);
begin
  return (select body from private.plans where id = v);
end $$;

-- Re-sending the same session is safe: phones save it first and may send it twice.
create function public.save_session(p_parent text, p_id uuid, p_at timestamptz, p_body jsonb, p_replay jsonb default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v uuid := private.parent(p_parent);
begin
  if p_id is null or p_at is null or p_at > now() + interval '10 minutes' or p_at < now() - interval '14 days' then raise exception 'invalid_time'; end if;
  if jsonb_typeof(p_body) is distinct from 'object' or octet_length(p_body::text) > 4000
     or coalesce(p_body ->> 'stop', '') not in ('done', 'early', 'pain') or coalesce(p_body ->> 'day', '') !~ '^\d{4}-\d\d-\d\d$'
     or coalesce(length(p_body ->> 'name'), 0) not between 1 and 60
     or jsonb_typeof(p_body -> 'n') is distinct from 'number' or jsonb_typeof(p_body -> 'target') is distinct from 'number'
     or octet_length(coalesce(p_replay::text, '')) > 80000 then raise exception 'invalid_session'; end if;
  if (select count(*) from private.sessions where plan_id = v and at > now() - interval '1 day') >= 60 then raise exception 'limit_reached'; end if;
  insert into private.sessions (id, plan_id, at, body, replay) values (p_id, v, p_at, p_body, nullif(p_replay, 'null'::jsonb)) on conflict (id) do nothing;
  -- Replays are the big part, so only the last week keeps them. History goes after 400 days.
  update private.sessions set replay = null where plan_id = v and replay is not null and at < now() - interval '7 days';
  delete from private.sessions where plan_id = v and at < now() - interval '400 days';
end $$;

create function public.get_family(p_family text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid := private.family(p_family);
begin
  return jsonb_build_object(
    'plan', (select body from private.plans where id = v),
    'sessions', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'at', at, 'body', body, 'replay', replay is not null) order by at desc), '[]')
                 from private.sessions where plan_id = v and at > now() - interval '62 days'));
end $$;

create function public.get_replay(p_family text, p_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid := private.family(p_family);
begin
  return (select replay from private.sessions where plan_id = v and id = p_id);
end $$;

-- The parent can take back what was shared without asking anyone.
create function public.clear_sessions(p_parent text) returns void language plpgsql security definer set search_path = '' as $$
declare v uuid := private.parent(p_parent);
begin
  delete from private.sessions where plan_id = v;
end $$;

create function public.delete_plan(p_family text) returns void language plpgsql security definer set search_path = '' as $$
declare v uuid := private.family(p_family);
begin
  delete from private.plans where id = v;
end $$;

create function public.health() returns boolean language sql stable security definer set search_path = ''
  as $$ select count(*) >= 0 from private.plans $$;

revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.create_plan(text, text, jsonb), public.update_plan(text, jsonb), public.get_plan(text),
  public.save_session(text, uuid, timestamptz, jsonb, jsonb), public.get_family(text), public.get_replay(text, uuid),
  public.clear_sessions(text), public.delete_plan(text), public.health() to anon;
