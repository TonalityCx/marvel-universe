create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  created_at timestamptz not null default now()
);

create table public.watch_records (
  user_id uuid not null references auth.users(id) on delete cascade,
  movie_id text not null check (movie_id ~ '^movie-[0-9]+$'),
  watched boolean not null,
  watched_at timestamptz,
  watch_count integer not null default 0 check (watch_count between 0 and 100000),
  updated_at timestamptz not null default now(),
  version integer not null default 1 check (version > 0),
  primary key (user_id, movie_id)
);

create table public.episode_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  episode_id text not null check (episode_id ~ '^tv-[0-9]+:s[0-9]+:e[0-9]+$'),
  watched boolean not null,
  watched_at timestamptz,
  updated_at timestamptz not null default now(),
  version integer not null default 1 check (version > 0),
  primary key (user_id, episode_id)
);

create table public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  content_type text not null check (content_type in ('movie', 'tv')),
  content_id text not null check (content_id ~ '^(movie|tv)-[0-9]+$'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1 check (version > 0),
  primary key (user_id, content_type, content_id),
  check (split_part(content_id, '-', 1) = content_type)
);

create table public.ratings (
  user_id uuid not null references auth.users(id) on delete cascade,
  content_type text not null check (content_type in ('movie', 'tv')),
  content_id text not null check (content_id ~ '^(movie|tv)-[0-9]+$'),
  score smallint check (score between 1 and 5),
  updated_at timestamptz not null default now(),
  version integer not null default 1 check (version > 0),
  primary key (user_id, content_type, content_id),
  check (split_part(content_id, '-', 1) = content_type)
);

create table public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  spoiler_mode boolean not null default true,
  theme text not null default 'dark' check (theme in ('dark', 'dim')),
  updated_at timestamptz not null default now(),
  version integer not null default 1 check (version > 0)
);

create table public.archive_operations (
  user_id uuid not null references auth.users(id) on delete cascade,
  operation_id uuid not null,
  result jsonb not null,
  primary key (user_id, operation_id)
);

do $$
declare
  relation text;
begin
  foreach relation in array array['profiles', 'watch_records','episode_progress','favorites','ratings','user_settings','archive_operations']
  loop
    execute format('alter table public.%I enable row level security', relation);
    execute format('revoke all on public.%I from anon, authenticated', relation);
    execute format('grant select, insert, update, delete on public.%I to authenticated', relation);
    execute format(
      'create policy owner_access on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      relation
    );
  end loop;
end
$$;

create function public.archive_snapshot(account uuid)
returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select coalesce(jsonb_agg(item), '[]'::jsonb)
  from (
    select jsonb_build_object('kind','watch','key',movie_id,'value',watched,'updatedAt',updated_at,'version',version,'watchedAt',watched_at,'count',watch_count) as item
      from public.watch_records where user_id = account and account = (select auth.uid())
    union all
    select jsonb_build_object('kind','episode','key',episode_id,'value',watched,'updatedAt',updated_at,'version',version,'watchedAt',watched_at)
      from public.episode_progress where user_id = account and account = (select auth.uid())
    union all
    select jsonb_build_object('kind','favorite','key',content_id,'value',active,'updatedAt',updated_at,'version',version)
      from public.favorites where user_id = account and account = (select auth.uid())
    union all
    select jsonb_build_object('kind','rating','key',content_id,'value',coalesce(score,0),'updatedAt',updated_at,'version',version)
      from public.ratings where user_id = account and account = (select auth.uid())
    union all
    select jsonb_build_object('kind','settings','key','preferences','value',jsonb_build_object('spoiler_mode',spoiler_mode,'theme',theme),'updatedAt',updated_at,'version',version)
      from public.user_settings where user_id = account and account = (select auth.uid())
  ) personal
$$;

create function public.archive_apply(operation jsonb)
returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  account uuid := auth.uid();
  operation_id_value uuid := (operation->>'id')::uuid;
  entry jsonb := operation->'entry';
  entry_kind text := entry->>'kind';
  entry_key text := entry->>'key';
  value jsonb := entry->'value';
  base integer := (operation->>'base')::integer;
  target_type text := split_part(entry_key, '-', 1);
  server_time timestamptz := clock_timestamp();
  current_entry jsonb;
  result_value jsonb;
  next_version integer;
  is_watched boolean;
  watched_time timestamptz;
  count_value integer;
begin
  if account is null or account is distinct from (operation->>'account')::uuid then
    raise insufficient_privilege using message = 'Account mismatch';
  end if;
  if operation_id_value is null or base is null or base < 0 or entry_key is null or entry_kind is null or
     entry_kind not in ('watch','episode','favorite','rating','settings') then
    raise invalid_parameter_value using message = 'Invalid archive operation';
  end if;

  -- A single authenticated account serializes retries and competing writers.
  perform pg_advisory_xact_lock(hashtextextended(account::text, 32229));
  select result into result_value from public.archive_operations
    where user_id = account and operation_id = operation_id_value;
  if found then return result_value; end if;

  select item into current_entry from jsonb_array_elements(public.archive_snapshot(account)) as item
    where item->>'kind' = entry_kind and item->>'key' = entry_key;
  if coalesce((current_entry->>'version')::integer,0) <> base then
    result_value := jsonb_build_object('accepted', false, 'entry', current_entry);
  else
    next_version := base + 1;
    if entry_kind in ('watch','episode') then
      is_watched := (value #>> '{}')::boolean;
      watched_time := case when is_watched then coalesce((entry->>'watchedAt')::timestamptz, server_time) end;
    end if;
    case entry_kind
      when 'watch' then
        count_value := coalesce((current_entry->>'count')::integer, (entry->>'count')::integer, 0);
        if is_watched and not coalesce((current_entry->>'value')::boolean,false) then
          count_value := greatest(count_value + case when current_entry is null then 0 else 1 end, 1);
        end if;
        insert into public.watch_records values(account,entry_key,is_watched,watched_time,count_value,server_time,next_version)
          on conflict (user_id,movie_id) do update set watched=excluded.watched, watched_at=excluded.watched_at,
            watch_count=excluded.watch_count, updated_at=excluded.updated_at, version=excluded.version;
      when 'episode' then
        insert into public.episode_progress values(account,entry_key,is_watched,watched_time,server_time,next_version)
          on conflict (user_id,episode_id) do update set watched=excluded.watched, watched_at=excluded.watched_at,
            updated_at=excluded.updated_at, version=excluded.version;
      when 'favorite' then
        insert into public.favorites values(account,target_type,entry_key,(value #>> '{}')::boolean,server_time,server_time,next_version)
          on conflict (user_id,content_type,content_id) do update set active=excluded.active, updated_at=excluded.updated_at, version=excluded.version;
      when 'rating' then
        insert into public.ratings values(account,target_type,entry_key,nullif((value #>> '{}')::smallint,0),server_time,next_version)
          on conflict (user_id,content_type,content_id) do update set score=excluded.score, updated_at=excluded.updated_at, version=excluded.version;
      when 'settings' then
        if entry_key <> 'preferences' then raise invalid_parameter_value using message = 'Invalid settings key'; end if;
        insert into public.user_settings values(account,(value->>'spoiler_mode')::boolean,value->>'theme',server_time,next_version)
          on conflict (user_id) do update set spoiler_mode=excluded.spoiler_mode, theme=excluded.theme,
            updated_at=excluded.updated_at, version=excluded.version;
    end case;
    select item into current_entry from jsonb_array_elements(public.archive_snapshot(account)) as item
      where item->>'kind' = entry_kind and item->>'key' = entry_key;
    result_value := jsonb_build_object('accepted', true, 'entry', current_entry);
  end if;

  insert into public.archive_operations values(account,operation_id_value,result_value);
  return result_value;
end
$$;

revoke all on function public.archive_snapshot(uuid) from public, anon;
revoke all on function public.archive_apply(jsonb) from public, anon;
grant execute on function public.archive_snapshot(uuid) to authenticated;
grant execute on function public.archive_apply(jsonb) to authenticated;
