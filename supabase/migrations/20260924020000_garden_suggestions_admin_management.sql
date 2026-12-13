create type public.suggestion_status as enum (
  'pendiente',
  'procesando',
  'aprobada',
  'rechazada'
);

create table public.garden_suggestions (
  id uuid primary key default gen_random_uuid(),
  garden_id uuid not null references public.guerrilla_gardens(id) on delete cascade,
  submitted_by uuid references auth.users(id) on delete set null,
  proposed_description text check (
    proposed_description is null or char_length(proposed_description) <= 2000
  ),
  description_present boolean not null default false,
  status public.suggestion_status not null default 'pendiente',
  rejection_reason text check (
    rejection_reason is null or char_length(btrim(rejection_reason)) between 1 and 500
  ),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint suggestion_review_consistent check (
    (
      status in ('pendiente', 'procesando')
      and rejection_reason is null
      and reviewed_by is null
      and reviewed_at is null
    )
    or (
      status = 'aprobada'
      and rejection_reason is null
      and reviewed_by is not null
      and reviewed_at is not null
    )
    or (
      status = 'rechazada'
      and rejection_reason is not null
      and reviewed_by is not null
      and reviewed_at is not null
    )
  )
);

create unique index garden_suggestions_one_pending_per_user_idx
  on public.garden_suggestions (garden_id, submitted_by)
  where status in ('pendiente', 'procesando') and submitted_by is not null;

create index garden_suggestions_garden_idx
  on public.garden_suggestions (garden_id, created_at desc);

create index garden_suggestions_submitter_idx
  on public.garden_suggestions (submitted_by, created_at desc)
  where submitted_by is not null;

create index garden_suggestions_status_idx
  on public.garden_suggestions (status, created_at desc);

create table public.garden_suggestion_photos (
  suggestion_id uuid not null references public.garden_suggestions(id) on delete cascade,
  photo_id uuid not null unique references public.garden_photos(id) on delete cascade,
  position smallint not null check (position between 0 and 4),
  primary key (suggestion_id, photo_id),
  unique (suggestion_id, position)
);

create trigger garden_suggestions_set_updated_at
before update on public.garden_suggestions
for each row execute function private.set_updated_at();

alter table public.garden_suggestions enable row level security;
alter table public.garden_suggestion_photos enable row level security;
revoke all on table public.garden_suggestions from anon, authenticated;
revoke all on table public.garden_suggestion_photos from anon, authenticated;
grant all on table public.garden_suggestions to service_role;
grant all on table public.garden_suggestion_photos to service_role;

alter table public.admin_audit_log
  add column suggestion_id uuid references public.garden_suggestions(id) on delete set null;

alter table public.admin_audit_log drop constraint admin_audit_log_action_check;
alter table public.admin_audit_log add constraint admin_audit_log_action_check check (
  action in (
    'approve', 'reject', 'soft_delete', 'admin_update', 'admin_delete',
    'suggestion_approve', 'suggestion_reject'
  )
);

create index admin_audit_log_suggestion_idx
  on public.admin_audit_log (suggestion_id, created_at desc)
  where suggestion_id is not null;

create or replace function public.list_admin_gardens(
  p_moderation public.moderation_status default null,
  p_limit integer default 51,
  p_cursor_created_at timestamptz default null,
  p_cursor_id uuid default null
)
returns table (
  id uuid,
  name text,
  status public.garden_status,
  moderation public.moderation_status,
  rejection_reason text,
  longitude double precision,
  latitude double precision,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_limit < 1 or p_limit > 51 then
    raise exception using errcode = '22023', message = 'INVALID_LIMIT';
  end if;
  if (p_cursor_created_at is null) <> (p_cursor_id is null) then
    raise exception using errcode = '22023', message = 'INVALID_CURSOR';
  end if;

  return query
  select
    garden.id,
    garden.name,
    garden.status,
    garden.moderation,
    garden.rejection_reason,
    extensions.st_x(garden.geom::extensions.geometry),
    extensions.st_y(garden.geom::extensions.geometry),
    garden.created_at,
    garden.updated_at
  from public.guerrilla_gardens as garden
  where garden.deleted_at is null
    and (p_moderation is null or garden.moderation = p_moderation)
    and (
      p_cursor_created_at is null
      or (garden.created_at, garden.id) < (p_cursor_created_at, p_cursor_id)
    )
  order by garden.created_at desc, garden.id desc
  limit p_limit;
end;
$$;

create function public.create_garden_suggestion(
  p_garden_id uuid,
  p_submitted_by uuid,
  p_description text,
  p_description_present boolean,
  p_photo_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_suggestion_id uuid;
  v_photo_count integer;
  v_existing_photo_count integer;
  v_requested_photo_count integer := coalesce(array_length(p_photo_ids, 1), 0);
  v_current_description text;
begin
  if p_submitted_by is null then
    raise exception using errcode = '22023', message = 'USER_REQUIRED';
  end if;
  if p_description_present and char_length(coalesce(p_description, '')) > 2000 then
    raise exception using errcode = '22023', message = 'INVALID_DESCRIPTION';
  end if;
  if not p_description_present and v_requested_photo_count = 0 then
    raise exception using errcode = '22023', message = 'EMPTY_SUGGESTION';
  end if;

  select garden.description into v_current_description
  from public.guerrilla_gardens as garden
  where garden.id = p_garden_id
    and garden.deleted_at is null
    and garden.moderation = 'aprobado'
  for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'GARDEN_NOT_PUBLIC';
  end if;

  if p_description_present
    and nullif(btrim(coalesce(p_description, '')), '') is not distinct from v_current_description
    and v_requested_photo_count = 0 then
    raise exception using errcode = '22023', message = 'EMPTY_SUGGESTION';
  end if;

  select count(*)::integer into v_existing_photo_count
  from public.garden_photos
  where garden_id = p_garden_id and status = 'publicada';

  if v_requested_photo_count > 5 or v_existing_photo_count + v_requested_photo_count > 5 then
    raise exception using errcode = '22023', message = 'PHOTO_LIMIT_EXCEEDED';
  end if;

  if v_requested_photo_count > 0 then
    select count(*)::integer into v_photo_count
    from public.garden_photos as photo
    where photo.id = any(p_photo_ids)
      and photo.owner_id = p_submitted_by
      and photo.garden_id is null
      and photo.status = 'subida'
      and photo.upload_expires_at > statement_timestamp()
      and not exists (
        select 1 from public.garden_suggestion_photos as linked
        where linked.photo_id = photo.id
      );
    if v_photo_count <> v_requested_photo_count then
      raise exception using errcode = 'P0001', message = 'INVALID_PHOTOS';
    end if;
  end if;

  insert into public.garden_suggestions (
    garden_id, submitted_by, proposed_description, description_present
  ) values (
    p_garden_id,
    p_submitted_by,
    case when p_description_present then nullif(btrim(coalesce(p_description, '')), '') else null end,
    p_description_present
  ) returning id into v_suggestion_id;

  if v_requested_photo_count > 0 then
    insert into public.garden_suggestion_photos (suggestion_id, photo_id, position)
    select v_suggestion_id, item.id, (item.ordinality - 1)::smallint
    from unnest(p_photo_ids) with ordinality as item(id, ordinality);

    update public.garden_photos
    set upload_expires_at = statement_timestamp() + interval '30 days'
    where id = any(p_photo_ids);
  end if;

  return v_suggestion_id;
exception
  when unique_violation then
    raise exception using errcode = 'P0001', message = 'SUGGESTION_ALREADY_PENDING';
end;
$$;

create function public.list_user_suggestions(p_user_id uuid, p_limit integer default 50)
returns table (
  id uuid,
  garden_id uuid,
  garden_name text,
  status public.suggestion_status,
  rejection_reason text,
  photo_count integer,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    suggestion.id,
    suggestion.garden_id,
    garden.name,
    suggestion.status,
    suggestion.rejection_reason,
    count(linked.photo_id)::integer,
    suggestion.created_at,
    suggestion.updated_at
  from public.garden_suggestions as suggestion
  join public.guerrilla_gardens as garden on garden.id = suggestion.garden_id
  left join public.garden_suggestion_photos as linked on linked.suggestion_id = suggestion.id
  where suggestion.submitted_by = p_user_id
  group by suggestion.id, garden.name
  order by suggestion.created_at desc
  limit least(greatest(p_limit, 1), 50);
$$;

create function public.list_reviewable_suggestions(
  p_user_id uuid,
  p_is_admin boolean,
  p_limit integer default 50
)
returns table (
  id uuid,
  garden_id uuid,
  garden_name text,
  status public.suggestion_status,
  submitted_by uuid,
  photo_count integer,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    suggestion.id,
    suggestion.garden_id,
    garden.name,
    suggestion.status,
    suggestion.submitted_by,
    count(linked.photo_id)::integer,
    suggestion.created_at,
    suggestion.updated_at
  from public.garden_suggestions as suggestion
  join public.guerrilla_gardens as garden on garden.id = suggestion.garden_id
  left join public.garden_suggestion_photos as linked on linked.suggestion_id = suggestion.id
  where suggestion.status = 'pendiente'
    and garden.deleted_at is null
    and (p_is_admin or garden.created_by = p_user_id)
  group by suggestion.id, garden.name
  order by suggestion.created_at asc
  limit least(greatest(p_limit, 1), 50);
$$;

create function public.get_garden_suggestion(
  p_id uuid,
  p_viewer_id uuid,
  p_is_admin boolean default false
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', suggestion.id,
    'gardenId', suggestion.garden_id,
    'gardenName', garden.name,
    'currentDescription', garden.description,
    'proposedDescription', suggestion.proposed_description,
    'descriptionPresent', suggestion.description_present,
    'status', suggestion.status,
    'rejectionReason', suggestion.rejection_reason,
    'submittedBy', suggestion.submitted_by,
    'canReview', p_is_admin or garden.created_by = p_viewer_id,
    'createdAt', suggestion.created_at,
    'updatedAt', suggestion.updated_at,
    'photos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', photo.id,
        'status', photo.status,
        'originalPath', photo.original_path,
        'publicPath', photo.public_path,
        'thumbnailPath', photo.thumbnail_path
      ) order by linked.position)
      from public.garden_suggestion_photos as linked
      join public.garden_photos as photo on photo.id = linked.photo_id
      where linked.suggestion_id = suggestion.id
    ), '[]'::jsonb)
  )
  from public.garden_suggestions as suggestion
  join public.guerrilla_gardens as garden on garden.id = suggestion.garden_id
  where suggestion.id = p_id
    and (
      p_is_admin
      or suggestion.submitted_by = p_viewer_id
      or garden.created_by = p_viewer_id
    );
$$;

create function public.begin_suggestion_approval(
  p_id uuid,
  p_actor_id uuid,
  p_is_admin boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_garden_id uuid;
  v_owner_id uuid;
  v_existing_photo_count integer;
  v_new_photo_count integer;
  v_result jsonb;
begin
  select suggestion.garden_id, garden.created_by
  into v_garden_id, v_owner_id
  from public.garden_suggestions as suggestion
  join public.guerrilla_gardens as garden on garden.id = suggestion.garden_id
  where suggestion.id = p_id
    and suggestion.status = 'pendiente'
    and garden.deleted_at is null
    and garden.moderation = 'aprobado'
  for update of suggestion, garden;
  if not found then
    raise exception using errcode = 'P0001', message = 'SUGGESTION_NOT_PENDING';
  end if;
  if not p_is_admin and v_owner_id is distinct from p_actor_id then
    raise exception using errcode = '42501', message = 'SUGGESTION_REVIEW_FORBIDDEN';
  end if;

  select count(*)::integer into v_existing_photo_count
  from public.garden_photos where garden_id = v_garden_id and status = 'publicada';
  select count(*)::integer into v_new_photo_count
  from public.garden_suggestion_photos where suggestion_id = p_id;
  if v_existing_photo_count + v_new_photo_count > 5 then
    raise exception using errcode = 'P0001', message = 'PHOTO_LIMIT_EXCEEDED';
  end if;

  update public.garden_suggestions set status = 'procesando' where id = p_id;
  update public.garden_photos as photo
  set status = 'procesando'
  from public.garden_suggestion_photos as linked
  where linked.suggestion_id = p_id
    and linked.photo_id = photo.id
    and photo.status in ('subida', 'fallida');

  select jsonb_build_object(
    'suggestionId', suggestion.id,
    'gardenId', suggestion.garden_id,
    'photos', coalesce((
      select jsonb_agg(jsonb_build_object('id', photo.id, 'originalPath', photo.original_path)
        order by linked.position)
      from public.garden_suggestion_photos as linked
      join public.garden_photos as photo on photo.id = linked.photo_id
      where linked.suggestion_id = suggestion.id and photo.status = 'procesando'
    ), '[]'::jsonb)
  ) into v_result
  from public.garden_suggestions as suggestion
  where suggestion.id = p_id;

  return v_result;
end;
$$;

create function public.complete_suggestion_approval(
  p_id uuid,
  p_actor_id uuid,
  p_request_id uuid,
  p_photo_ids uuid[],
  p_public_paths text[],
  p_thumbnail_paths text[]
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_garden_id uuid;
  v_existing_photo_count integer;
  v_photo_count integer := coalesce(array_length(p_photo_ids, 1), 0);
begin
  if v_photo_count <> coalesce(array_length(p_public_paths, 1), 0)
    or v_photo_count <> coalesce(array_length(p_thumbnail_paths, 1), 0) then
    raise exception using errcode = '22023', message = 'INVALID_PROCESSED_PHOTOS';
  end if;

  select garden_id into v_garden_id
  from public.garden_suggestions
  where id = p_id and status = 'procesando'
  for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'SUGGESTION_NOT_PROCESSING';
  end if;

  select count(*)::integer into v_existing_photo_count
  from public.garden_photos where garden_id = v_garden_id and status = 'publicada';
  if v_existing_photo_count + v_photo_count > 5 then
    raise exception using errcode = 'P0001', message = 'PHOTO_LIMIT_EXCEEDED';
  end if;

  if v_photo_count > 0 then
    if (
      select count(*) from public.garden_photos as photo
      join public.garden_suggestion_photos as linked on linked.photo_id = photo.id
      where linked.suggestion_id = p_id
        and photo.id = any(p_photo_ids)
        and photo.status = 'procesando'
    ) <> v_photo_count then
      raise exception using errcode = 'P0001', message = 'PHOTOS_NOT_PROCESSING';
    end if;

    update public.garden_photos as photo
    set garden_id = v_garden_id,
        position = (v_existing_photo_count + processed.n - 1)::smallint,
        status = 'publicada',
        public_path = processed.public_path,
        thumbnail_path = processed.thumbnail_path,
        published_at = statement_timestamp()
    from (
      select ids.id, ids.n, public_paths.path as public_path, thumbnails.path as thumbnail_path
      from unnest(p_photo_ids) with ordinality as ids(id, n)
      join unnest(p_public_paths) with ordinality as public_paths(path, n) using (n)
      join unnest(p_thumbnail_paths) with ordinality as thumbnails(path, n) using (n)
    ) as processed
    where photo.id = processed.id;
  end if;

  update public.guerrilla_gardens as garden
  set description = case
    when suggestion.description_present then suggestion.proposed_description
    else garden.description
  end
  from public.garden_suggestions as suggestion
  where suggestion.id = p_id and garden.id = suggestion.garden_id;

  update public.garden_suggestions
  set status = 'aprobada', reviewed_by = p_actor_id, reviewed_at = statement_timestamp()
  where id = p_id and status = 'procesando';

  insert into public.admin_audit_log (
    actor_id, garden_id, suggestion_id, action, request_id
  ) values (
    p_actor_id, v_garden_id, p_id, 'suggestion_approve', p_request_id
  );
  return true;
end;
$$;

create function public.fail_suggestion_approval(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.garden_photos as photo
  set status = 'fallida'
  from public.garden_suggestion_photos as linked
  where linked.suggestion_id = p_id
    and linked.photo_id = photo.id
    and photo.status = 'procesando';
  update public.garden_suggestions set status = 'pendiente'
  where id = p_id and status = 'procesando';
end;
$$;

create function public.reject_garden_suggestion(
  p_id uuid,
  p_actor_id uuid,
  p_is_admin boolean,
  p_request_id uuid,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_garden_id uuid;
  v_owner_id uuid;
  v_paths text[];
begin
  if char_length(btrim(p_reason)) < 1 or char_length(btrim(p_reason)) > 500 then
    raise exception using errcode = '22023', message = 'INVALID_REJECTION_REASON';
  end if;
  select suggestion.garden_id, garden.created_by
  into v_garden_id, v_owner_id
  from public.garden_suggestions as suggestion
  join public.guerrilla_gardens as garden on garden.id = suggestion.garden_id
  where suggestion.id = p_id and suggestion.status = 'pendiente'
  for update of suggestion;
  if not found then
    raise exception using errcode = 'P0001', message = 'SUGGESTION_NOT_PENDING';
  end if;
  if not p_is_admin and v_owner_id is distinct from p_actor_id then
    raise exception using errcode = '42501', message = 'SUGGESTION_REVIEW_FORBIDDEN';
  end if;

  select coalesce(array_agg(photo.original_path), '{}'::text[]) into v_paths
  from public.garden_suggestion_photos as linked
  join public.garden_photos as photo on photo.id = linked.photo_id
  where linked.suggestion_id = p_id;

  delete from public.garden_photos
  where id in (
    select photo_id from public.garden_suggestion_photos where suggestion_id = p_id
  );

  update public.garden_suggestions
  set status = 'rechazada',
      rejection_reason = btrim(p_reason),
      reviewed_by = p_actor_id,
      reviewed_at = statement_timestamp()
  where id = p_id;

  insert into public.admin_audit_log (
    actor_id, garden_id, suggestion_id, action, reason, request_id
  ) values (
    p_actor_id, v_garden_id, p_id, 'suggestion_reject', btrim(p_reason), p_request_id
  );
  return jsonb_build_object('originalPaths', to_jsonb(v_paths));
end;
$$;

create function public.update_admin_garden(
  p_actor_id uuid,
  p_request_id uuid,
  p_id uuid,
  p_name text default null,
  p_description text default null,
  p_description_present boolean default false,
  p_longitude double precision default null,
  p_latitude double precision default null,
  p_status public.garden_status default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_point extensions.geography(Point, 4326);
begin
  if (p_longitude is null) <> (p_latitude is null) then
    raise exception using errcode = '22023', message = 'INVALID_COORDINATES';
  end if;
  if p_longitude is not null then
    if p_longitude < -180 or p_longitude > 180 or p_latitude < -90 or p_latitude > 90 then
      raise exception using errcode = '22023', message = 'INVALID_COORDINATES';
    end if;
    v_point := extensions.st_setsrid(
      extensions.st_makepoint(p_longitude, p_latitude), 4326
    )::extensions.geography;
    if not exists (
      select 1 from public.service_areas as area
      where area.slug = 'madrid-municipio'
        and extensions.st_covers(area.geom, v_point::extensions.geometry)
    ) then
      raise exception using errcode = 'P0001', message = 'GARDEN_OUTSIDE_SERVICE_AREA';
    end if;
    if exists (
      select 1 from public.guerrilla_gardens as other
      where other.id <> p_id
        and other.deleted_at is null
        and other.moderation <> 'rechazado'
        and extensions.st_dwithin(other.geom, v_point, 25)
    ) then
      raise exception using errcode = 'P0001', message = 'GARDEN_TOO_CLOSE';
    end if;
  end if;

  update public.guerrilla_gardens
  set name = coalesce(nullif(btrim(p_name), ''), name),
      description = case
        when p_description_present then nullif(btrim(coalesce(p_description, '')), '')
        else description
      end,
      geom = coalesce(v_point, geom),
      status = coalesce(p_status, status)
  where id = p_id and deleted_at is null;
  if not found then return false; end if;

  insert into public.admin_audit_log (actor_id, garden_id, action, request_id)
  values (p_actor_id, p_id, 'admin_update', p_request_id);
  return true;
end;
$$;

create function public.soft_delete_admin_garden(
  p_actor_id uuid,
  p_request_id uuid,
  p_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.guerrilla_gardens
  set deleted_at = statement_timestamp()
  where id = p_id and deleted_at is null;
  if not found then return false; end if;
  insert into public.admin_audit_log (actor_id, garden_id, action, request_id)
  values (p_actor_id, p_id, 'admin_delete', p_request_id);
  return true;
end;
$$;

create or replace function public.claim_expired_cleanup()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_orphan_paths text[];
  v_retained_original_paths text[];
  v_idempotencies integer;
begin
  with expired as (
    delete from public.api_idempotency
    where expires_at <= statement_timestamp()
    returning 1
  ) select count(*)::integer into v_idempotencies from expired;

  with orphaned as (
    delete from public.garden_photos as photo
    where photo.garden_id is null
      and photo.upload_expires_at <= statement_timestamp()
      and not exists (
        select 1 from public.garden_suggestion_photos as linked where linked.photo_id = photo.id
      )
    returning photo.original_path
  ) select coalesce(array_agg(original_path), '{}'::text[])
    into v_orphan_paths from orphaned;

  with retained as (
    update public.garden_photos as photo
    set original_deleted_at = statement_timestamp()
    from public.guerrilla_gardens as garden
    where photo.garden_id = garden.id
      and photo.original_deleted_at is null
      and (
        (garden.moderated_at is not null and garden.moderated_at <= statement_timestamp() - interval '30 days')
        or (garden.deleted_at is not null and garden.deleted_at <= statement_timestamp() - interval '30 days')
      )
    returning photo.original_path
  ) select coalesce(array_agg(original_path), '{}'::text[])
    into v_retained_original_paths from retained;

  return jsonb_build_object(
    'idempotenciesDeleted', v_idempotencies,
    'orphanOriginalPaths', to_jsonb(v_orphan_paths),
    'retainedOriginalPaths', to_jsonb(v_retained_original_paths)
  );
end;
$$;

create or replace function public.preview_expired_cleanup()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'orphanOriginalPaths', coalesce((
      select jsonb_agg(photo.original_path) from public.garden_photos as photo
      where photo.garden_id is null
        and photo.upload_expires_at <= statement_timestamp()
        and not exists (
          select 1 from public.garden_suggestion_photos as linked where linked.photo_id = photo.id
        )
    ), '[]'::jsonb),
    'retainedOriginalPaths', coalesce((
      select jsonb_agg(photo.original_path)
      from public.garden_photos as photo
      join public.guerrilla_gardens as garden on garden.id = photo.garden_id
      where photo.original_deleted_at is null
        and (
          (garden.moderated_at is not null and garden.moderated_at <= statement_timestamp() - interval '30 days')
          or (garden.deleted_at is not null and garden.deleted_at <= statement_timestamp() - interval '30 days')
        )
    ), '[]'::jsonb)
  );
$$;

create or replace function public.finalize_expired_cleanup(
  p_orphan_paths text[],
  p_retained_paths text[]
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_idempotencies integer;
begin
  delete from public.garden_photos as photo
  where photo.garden_id is null
    and photo.upload_expires_at <= statement_timestamp()
    and photo.original_path = any(p_orphan_paths)
    and not exists (
      select 1 from public.garden_suggestion_photos as linked where linked.photo_id = photo.id
    );

  update public.garden_photos
  set original_deleted_at = statement_timestamp()
  where original_deleted_at is null and original_path = any(p_retained_paths);

  with expired as (
    delete from public.api_idempotency where expires_at <= statement_timestamp() returning 1
  ) select count(*)::integer into v_idempotencies from expired;
  return v_idempotencies;
end;
$$;

revoke all on function public.create_garden_suggestion(uuid, uuid, text, boolean, uuid[]) from public, anon, authenticated;
revoke all on function public.list_user_suggestions(uuid, integer) from public, anon, authenticated;
revoke all on function public.list_reviewable_suggestions(uuid, boolean, integer) from public, anon, authenticated;
revoke all on function public.get_garden_suggestion(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.begin_suggestion_approval(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.complete_suggestion_approval(uuid, uuid, uuid, uuid[], text[], text[]) from public, anon, authenticated;
revoke all on function public.fail_suggestion_approval(uuid) from public, anon, authenticated;
revoke all on function public.reject_garden_suggestion(uuid, uuid, boolean, uuid, text) from public, anon, authenticated;
revoke all on function public.update_admin_garden(uuid, uuid, uuid, text, text, boolean, double precision, double precision, public.garden_status) from public, anon, authenticated;
revoke all on function public.soft_delete_admin_garden(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.create_garden_suggestion(uuid, uuid, text, boolean, uuid[]) to service_role;
grant execute on function public.list_user_suggestions(uuid, integer) to service_role;
grant execute on function public.list_reviewable_suggestions(uuid, boolean, integer) to service_role;
grant execute on function public.get_garden_suggestion(uuid, uuid, boolean) to service_role;
grant execute on function public.begin_suggestion_approval(uuid, uuid, boolean) to service_role;
grant execute on function public.complete_suggestion_approval(uuid, uuid, uuid, uuid[], text[], text[]) to service_role;
grant execute on function public.fail_suggestion_approval(uuid) to service_role;
grant execute on function public.reject_garden_suggestion(uuid, uuid, boolean, uuid, text) to service_role;
grant execute on function public.update_admin_garden(uuid, uuid, uuid, text, text, boolean, double precision, double precision, public.garden_status) to service_role;
grant execute on function public.soft_delete_admin_garden(uuid, uuid, uuid) to service_role;

