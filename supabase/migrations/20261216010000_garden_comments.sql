create table public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (
    nickname = btrim(nickname)
    and char_length(nickname) between 2 and 30
    and nickname !~ '[[:cntrl:]]'
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index user_profiles_nickname_unique_idx
  on public.user_profiles (lower(nickname));

create trigger user_profiles_set_updated_at
before update on public.user_profiles
for each row execute function private.set_updated_at();

create table public.garden_comments (
  id uuid primary key default gen_random_uuid(),
  garden_id uuid not null references public.guerrilla_gardens(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 1500),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index garden_comments_garden_created_idx
  on public.garden_comments (garden_id, created_at desc, id desc)
  where deleted_at is null;

create table public.garden_comment_reports (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.garden_comments(id) on delete cascade,
  reported_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null,
  resolution text check (resolution in ('dismissed', 'removed')),
  unique (comment_id, reported_by)
);

create index garden_comment_reports_pending_idx
  on public.garden_comment_reports (created_at, comment_id)
  where resolved_at is null;

alter table public.user_profiles enable row level security;
alter table public.garden_comments enable row level security;
alter table public.garden_comment_reports enable row level security;
revoke all on table public.user_profiles, public.garden_comments, public.garden_comment_reports
  from public, anon, authenticated;
grant all on table public.user_profiles, public.garden_comments, public.garden_comment_reports
  to service_role;

create function public.get_user_nickname(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select profile.nickname from public.user_profiles as profile where profile.user_id = p_user_id;
$$;

create function public.set_user_nickname(p_user_id uuid, p_nickname text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nickname text := btrim(coalesce(p_nickname, ''));
begin
  if p_user_id is null or char_length(v_nickname) not between 2 and 30
    or v_nickname ~ '[[:cntrl:]]' then
    raise exception using errcode = '22023', message = 'INVALID_NICKNAME';
  end if;
  insert into public.user_profiles (user_id, nickname)
  values (p_user_id, v_nickname)
  on conflict (user_id) do update set nickname = excluded.nickname
  returning nickname into v_nickname;
  return v_nickname;
end;
$$;

create function public.list_garden_comments(
  p_garden_id uuid,
  p_viewer_id uuid,
  p_is_admin boolean default false
)
returns table (
  id uuid,
  garden_id uuid,
  author_id uuid,
  nickname text,
  body text,
  created_at timestamptz,
  is_own boolean,
  reported_by_viewer boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    comment.id,
    comment.garden_id,
    comment.author_id,
    coalesce(profile.nickname, 'Usuario eliminado'),
    comment.body,
    comment.created_at,
    comment.author_id = p_viewer_id,
    exists (
      select 1 from public.garden_comment_reports as report
      where report.comment_id = comment.id
        and report.reported_by = p_viewer_id
        and report.resolved_at is null
    )
  from public.garden_comments as comment
  join public.guerrilla_gardens as garden on garden.id = comment.garden_id
  left join public.user_profiles as profile on profile.user_id = comment.author_id
  where comment.garden_id = p_garden_id
    and comment.deleted_at is null
    and garden.deleted_at is null
    and (garden.moderation = 'aprobado' or garden.created_by = p_viewer_id or p_is_admin)
  order by comment.created_at desc, comment.id desc;
$$;

create function public.create_garden_comment(p_garden_id uuid, p_author_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_body text := btrim(coalesce(p_body, ''));
begin
  if char_length(v_body) not between 1 and 1500 then
    raise exception using errcode = '22023', message = 'INVALID_COMMENT';
  end if;
  if not exists (select 1 from public.user_profiles where user_id = p_author_id) then
    raise exception using errcode = 'P0001', message = 'NICKNAME_REQUIRED';
  end if;
  if not exists (
    select 1 from public.guerrilla_gardens
    where id = p_garden_id and deleted_at is null and moderation = 'aprobado'
  ) then
    raise exception using errcode = 'P0001', message = 'GARDEN_NOT_PUBLIC';
  end if;
  insert into public.garden_comments (garden_id, author_id, body)
  values (p_garden_id, p_author_id, v_body)
  returning id into v_id;
  return v_id;
end;
$$;

create function public.report_garden_comment(p_comment_id uuid, p_reported_by uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.garden_comments
    where id = p_comment_id and author_id = p_reported_by and deleted_at is null
  ) then
    raise exception using errcode = 'P0001', message = 'SELF_REPORT';
  end if;
  if not exists (
    select 1
    from public.garden_comments as comment
    join public.guerrilla_gardens as garden on garden.id = comment.garden_id
    where comment.id = p_comment_id and comment.deleted_at is null
      and garden.deleted_at is null and garden.moderation = 'aprobado'
  ) then
    return false;
  end if;
  insert into public.garden_comment_reports (comment_id, reported_by)
  values (p_comment_id, p_reported_by)
  on conflict (comment_id, reported_by) do nothing;
  return true;
end;
$$;

create function public.list_reported_garden_comments()
returns table (
  comment_id uuid,
  garden_id uuid,
  garden_name text,
  author_nickname text,
  body text,
  comment_created_at timestamptz,
  report_count integer,
  first_reported_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    comment.id,
    garden.id,
    garden.name,
    coalesce(profile.nickname, 'Usuario eliminado'),
    comment.body,
    comment.created_at,
    count(report.id)::integer,
    min(report.created_at)
  from public.garden_comment_reports as report
  join public.garden_comments as comment on comment.id = report.comment_id
  join public.guerrilla_gardens as garden on garden.id = comment.garden_id
  left join public.user_profiles as profile on profile.user_id = comment.author_id
  where report.resolved_at is null and comment.deleted_at is null
  group by comment.id, garden.id, garden.name, profile.nickname
  order by min(report.created_at), comment.id;
$$;

create function public.moderate_garden_comment_reports(
  p_comment_id uuid,
  p_moderator_id uuid,
  p_action text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_action not in ('dismiss', 'remove') then
    raise exception using errcode = '22023', message = 'INVALID_MODERATION_ACTION';
  end if;
  if p_action = 'remove' then
    update public.garden_comments
    set deleted_at = statement_timestamp()
    where id = p_comment_id and deleted_at is null;
  end if;
  update public.garden_comment_reports
  set resolved_at = statement_timestamp(), resolved_by = p_moderator_id,
      resolution = case when p_action = 'remove' then 'removed' else 'dismissed' end
  where comment_id = p_comment_id and resolved_at is null;
  return found;
end;
$$;

revoke all on function public.get_user_nickname(uuid) from public, anon, authenticated;
revoke all on function public.set_user_nickname(uuid, text) from public, anon, authenticated;
revoke all on function public.list_garden_comments(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.create_garden_comment(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.report_garden_comment(uuid, uuid) from public, anon, authenticated;
revoke all on function public.list_reported_garden_comments() from public, anon, authenticated;
revoke all on function public.moderate_garden_comment_reports(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.get_user_nickname(uuid) to service_role;
grant execute on function public.set_user_nickname(uuid, text) to service_role;
grant execute on function public.list_garden_comments(uuid, uuid, boolean) to service_role;
grant execute on function public.create_garden_comment(uuid, uuid, text) to service_role;
grant execute on function public.report_garden_comment(uuid, uuid) to service_role;
grant execute on function public.list_reported_garden_comments() to service_role;
grant execute on function public.moderate_garden_comment_reports(uuid, uuid, text) to service_role;
