create or replace function public.get_visible_garden(
  p_id uuid,
  p_viewer_id uuid default null,
  p_is_admin boolean default false
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'id', garden.id,
    'name', garden.name,
    'description', garden.description,
    'longitude', extensions.st_x(garden.geom::extensions.geometry),
    'latitude', extensions.st_y(garden.geom::extensions.geometry),
    'status', garden.status,
    'moderation', garden.moderation,
    'rejectionReason', garden.rejection_reason,
    'createdBy', garden.created_by,
    'createdAt', garden.created_at,
    'updatedAt', garden.updated_at,
    'photos', coalesce(
      (
        select pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'id', photo.id,
            'status', photo.status,
            'originalPath', case
              when garden.created_by = p_viewer_id or p_is_admin then photo.original_path
              else null
            end,
            'publicPath', photo.public_path,
            'thumbnailPath', photo.thumbnail_path,
            'takenOn', photo.taken_on
          )
          order by photo.taken_on desc, photo.position desc
        )
        from public.garden_photos as photo
        where photo.garden_id = garden.id
          and (
            photo.status = 'publicada'
            or garden.created_by = p_viewer_id
            or p_is_admin
          )
      ),
      '[]'::jsonb
    )
  )
  from public.guerrilla_gardens as garden
  where garden.id = p_id
    and garden.deleted_at is null
    and (
      garden.moderation = 'aprobado'
      or garden.created_by = p_viewer_id
      or p_is_admin
    );
$$;

create or replace function public.get_garden_suggestion(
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
    'canReview', coalesce(p_is_admin, false)
      or coalesce(garden.created_by = p_viewer_id, false),
    'createdAt', suggestion.created_at,
    'updatedAt', suggestion.updated_at,
    'photos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', photo.id,
        'status', photo.status,
        'originalPath', photo.original_path,
        'publicPath', photo.public_path,
        'thumbnailPath', photo.thumbnail_path,
        'takenOn', photo.taken_on
      ) order by photo.taken_on desc, linked.position desc)
      from public.garden_suggestion_photos as linked
      join public.garden_photos as photo on photo.id = linked.photo_id
      where linked.suggestion_id = suggestion.id
    ), '[]'::jsonb)
  )
  from public.garden_suggestions as suggestion
  join public.guerrilla_gardens as garden on garden.id = suggestion.garden_id
  where suggestion.id = p_id
    and (
      coalesce(p_is_admin, false)
      or suggestion.submitted_by = p_viewer_id
      or garden.created_by = p_viewer_id
    );
$$;

create or replace function public.create_garden_suggestion(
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
  if v_requested_photo_count > 5 then
    raise exception using errcode = '22023', message = 'PHOTO_LIMIT_EXCEEDED';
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

  if v_existing_photo_count + v_requested_photo_count > 50 then
    raise exception using errcode = '22023', message = 'GARDEN_PHOTO_LIMIT_EXCEEDED';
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

create or replace function public.begin_suggestion_approval(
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
  v_processing_photo_count integer;
  v_requested_photo_count integer;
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
  from public.garden_photos
  where garden_id = v_garden_id and status = 'publicada';

  select count(*)::integer into v_requested_photo_count
  from public.garden_suggestion_photos
  where suggestion_id = p_id;

  select count(*)::integer into v_processing_photo_count
  from public.garden_suggestions as processing_suggestion
  join public.garden_suggestion_photos as linked
    on linked.suggestion_id = processing_suggestion.id
  join public.garden_photos as photo on photo.id = linked.photo_id
  where processing_suggestion.garden_id = v_garden_id
    and processing_suggestion.status = 'procesando'
    and processing_suggestion.id <> p_id
    and photo.status = 'procesando';

  if v_existing_photo_count + v_processing_photo_count + v_requested_photo_count > 50 then
    raise exception using errcode = '22023', message = 'GARDEN_PHOTO_LIMIT_EXCEEDED';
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

create or replace function public.complete_suggestion_approval(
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
  v_next_position integer;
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

  perform 1 from public.guerrilla_gardens where id = v_garden_id for update;

  select count(*)::integer into v_existing_photo_count
  from public.garden_photos
  where garden_id = v_garden_id and status = 'publicada';

  if v_existing_photo_count + v_photo_count > 50 then
    raise exception using errcode = '22023', message = 'GARDEN_PHOTO_LIMIT_EXCEEDED';
  end if;

  select coalesce(max(position), -1) + 1 into v_next_position
  from public.garden_photos where garden_id = v_garden_id;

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
        position = (v_next_position + processed.n - 1)::smallint,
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

revoke all on function public.get_visible_garden(uuid, uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.get_visible_garden(uuid, uuid, boolean)
  to service_role;

revoke all on function public.get_garden_suggestion(uuid, uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.get_garden_suggestion(uuid, uuid, boolean)
  to service_role;

revoke all on function public.create_garden_suggestion(uuid, uuid, text, boolean, uuid[])
  from public, anon, authenticated;
grant execute on function public.create_garden_suggestion(uuid, uuid, text, boolean, uuid[])
  to service_role;

revoke all on function public.begin_suggestion_approval(uuid, uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.begin_suggestion_approval(uuid, uuid, boolean)
  to service_role;

revoke all on function public.complete_suggestion_approval(uuid, uuid, uuid, uuid[], text[], text[])
  from public, anon, authenticated;
grant execute on function public.complete_suggestion_approval(uuid, uuid, uuid, uuid[], text[], text[])
  to service_role;
