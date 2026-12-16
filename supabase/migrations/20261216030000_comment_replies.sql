alter table public.garden_comments
  add column parent_comment_id uuid references public.garden_comments(id) on delete cascade;

create index garden_comments_parent_created_idx
  on public.garden_comments (parent_comment_id, created_at, id)
  where deleted_at is null and parent_comment_id is not null;

create function private.validate_garden_comment_parent()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_parent_garden_id uuid;
  v_grandparent_id uuid;
begin
  if new.parent_comment_id is null then
    return new;
  end if;

  select parent.garden_id, parent.parent_comment_id
  into v_parent_garden_id, v_grandparent_id
  from public.garden_comments as parent
  where parent.id = new.parent_comment_id and parent.deleted_at is null;

  if not found or v_parent_garden_id <> new.garden_id then
    raise exception using errcode = 'P0001', message = 'COMMENT_PARENT_NOT_FOUND';
  end if;
  if v_grandparent_id is not null then
    raise exception using errcode = 'P0001', message = 'NESTED_REPLY_NOT_ALLOWED';
  end if;

  return new;
end;
$$;

create trigger garden_comments_validate_parent
before insert or update of parent_comment_id, garden_id on public.garden_comments
for each row execute function private.validate_garden_comment_parent();

drop function public.list_garden_comments(uuid, uuid, boolean);

create function public.list_garden_comments(
  p_garden_id uuid,
  p_viewer_id uuid,
  p_is_admin boolean default false
)
returns table (
  id uuid,
  garden_id uuid,
  parent_comment_id uuid,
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
    comment.parent_comment_id,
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
  left join public.garden_comments as parent on parent.id = comment.parent_comment_id
  left join public.user_profiles as profile on profile.user_id = comment.author_id
  where comment.garden_id = p_garden_id
    and comment.deleted_at is null
    and (comment.parent_comment_id is null or parent.deleted_at is null)
    and garden.deleted_at is null
    and (garden.moderation = 'aprobado' or garden.created_by = p_viewer_id or p_is_admin)
  order by
    coalesce(parent.created_at, comment.created_at) desc,
    comment.parent_comment_id is not null,
    comment.created_at,
    comment.id;
$$;

revoke all on function public.list_garden_comments(uuid, uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.list_garden_comments(uuid, uuid, boolean)
  to service_role;

drop function public.create_garden_comment(uuid, uuid, text);

create function public.create_garden_comment(
  p_garden_id uuid,
  p_author_id uuid,
  p_body text,
  p_parent_comment_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_body text := btrim(coalesce(p_body, ''));
  v_parent_parent_id uuid;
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

  if p_parent_comment_id is not null then
    select parent.parent_comment_id
    into v_parent_parent_id
    from public.garden_comments as parent
    where parent.id = p_parent_comment_id
      and parent.garden_id = p_garden_id
      and parent.deleted_at is null;

    if not found then
      raise exception using errcode = 'P0001', message = 'COMMENT_PARENT_NOT_FOUND';
    end if;
    if v_parent_parent_id is not null then
      raise exception using errcode = 'P0001', message = 'NESTED_REPLY_NOT_ALLOWED';
    end if;
  end if;

  insert into public.garden_comments (garden_id, parent_comment_id, author_id, body)
  values (p_garden_id, p_parent_comment_id, p_author_id, v_body)
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.create_garden_comment(uuid, uuid, text, uuid)
  from public, anon, authenticated;
grant execute on function public.create_garden_comment(uuid, uuid, text, uuid)
  to service_role;
