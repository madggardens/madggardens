alter table public.garden_suggestions
  add column proposed_name text,
  add column name_present boolean not null default false,
  add column proposed_longitude double precision,
  add column proposed_latitude double precision,
  add column location_present boolean not null default false,
  add column proposed_status public.garden_status,
  add column status_present boolean not null default false,
  add column proposed_needs text[] not null default '{}',
  add column needs_present boolean not null default false,
  add column plants_present boolean not null default false;

alter table public.garden_suggestions
  add constraint garden_suggestions_name_check check (
    (not name_present and proposed_name is null)
    or (name_present and char_length(btrim(proposed_name)) between 1 and 120)
  ),
  add constraint garden_suggestions_location_check check (
    (not location_present and proposed_longitude is null and proposed_latitude is null)
    or (
      location_present
      and proposed_longitude between -180 and 180
      and proposed_latitude between -90 and 90
    )
  ),
  add constraint garden_suggestions_status_check check (
    (not status_present and proposed_status is null)
    or (status_present and proposed_status is not null)
  ),
  add constraint garden_suggestions_needs_check check (
    cardinality(proposed_needs) <= 4
    and proposed_needs <@ array[
      'summer_watering', 'weed_removal', 'waste_cleanup', 'new_plants'
    ]::text[]
  );

create function public.create_garden_suggestion_v2(
  p_garden_id uuid,
  p_submitted_by uuid,
  p_name text,
  p_name_present boolean,
  p_description text,
  p_description_present boolean,
  p_longitude double precision,
  p_latitude double precision,
  p_location_present boolean,
  p_status public.garden_status,
  p_status_present boolean,
  p_needs text[],
  p_needs_present boolean,
  p_plants_present boolean,
  p_photo_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_other_present boolean := p_name_present or p_location_present or p_status_present
    or p_needs_present or p_plants_present;
  v_current_description text;
  v_point extensions.geography(Point, 4326);
  v_bootstrap_description text := '__madggardens_field_suggestion__';
begin
  if not p_description_present
    and coalesce(array_length(p_photo_ids, 1), 0) = 0
    and not v_other_present then
    raise exception using errcode = '22023', message = 'EMPTY_SUGGESTION';
  end if;
  if p_name_present and (char_length(btrim(coalesce(p_name, ''))) < 1
    or char_length(btrim(p_name)) > 120) then
    raise exception using errcode = '22023', message = 'INVALID_NAME';
  end if;
  if p_needs_present and (
    cardinality(coalesce(p_needs, '{}'::text[])) > 4
    or cardinality(coalesce(p_needs, '{}'::text[])) <>
      (select count(distinct value) from unnest(coalesce(p_needs, '{}'::text[])) as value)
    or exists (
      select 1 from unnest(coalesce(p_needs, '{}'::text[])) as value
      where value not in ('summer_watering', 'weed_removal', 'waste_cleanup', 'new_plants')
    )
  ) then
    raise exception using errcode = '22023', message = 'INVALID_GARDEN_NEEDS';
  end if;
  if p_location_present then
    if p_longitude is null or p_latitude is null
      or p_longitude < -180 or p_longitude > 180
      or p_latitude < -90 or p_latitude > 90 then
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
      select 1 from public.guerrilla_gardens as garden
      where garden.id <> p_garden_id
        and garden.deleted_at is null
        and garden.moderation <> 'rechazado'
        and extensions.st_dwithin(garden.geom, v_point, 25)
    ) then
      raise exception using errcode = 'P0001', message = 'GARDEN_TOO_CLOSE';
    end if;
  end if;

  select description into v_current_description
  from public.guerrilla_gardens
  where id = p_garden_id and deleted_at is null and moderation = 'aprobado';
  if not found then
    raise exception using errcode = 'P0001', message = 'GARDEN_NOT_PUBLIC';
  end if;

  if v_other_present and coalesce(array_length(p_photo_ids, 1), 0) = 0 then
    if v_current_description = v_bootstrap_description then
      v_bootstrap_description := v_bootstrap_description || '_2';
    end if;
    v_id := public.create_garden_suggestion(
      p_garden_id, p_submitted_by, v_bootstrap_description, true, p_photo_ids
    );
  else
    v_id := public.create_garden_suggestion(
      p_garden_id, p_submitted_by, p_description, p_description_present, p_photo_ids
    );
  end if;

  update public.garden_suggestions
  set proposed_name = case when p_name_present then btrim(p_name) end,
      name_present = p_name_present,
      proposed_description = case
        when p_description_present then nullif(btrim(coalesce(p_description, '')), '')
      end,
      description_present = p_description_present,
      proposed_longitude = case when p_location_present then p_longitude end,
      proposed_latitude = case when p_location_present then p_latitude end,
      location_present = p_location_present,
      proposed_status = case when p_status_present then p_status end,
      status_present = p_status_present,
      proposed_needs = case when p_needs_present then coalesce(p_needs, '{}'::text[]) else '{}' end,
      needs_present = p_needs_present,
      plants_present = p_plants_present
  where id = v_id;

  return v_id;
end;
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
    'currentName', garden.name,
    'proposedName', suggestion.proposed_name,
    'namePresent', suggestion.name_present,
    'currentDescription', garden.description,
    'proposedDescription', suggestion.proposed_description,
    'descriptionPresent', suggestion.description_present,
    'currentLocation', jsonb_build_object(
      'type', 'Point',
      'coordinates', jsonb_build_array(
        extensions.st_x(garden.geom::extensions.geometry),
        extensions.st_y(garden.geom::extensions.geometry)
      )
    ),
    'proposedLocation', case when suggestion.location_present then jsonb_build_object(
      'type', 'Point',
      'coordinates', jsonb_build_array(suggestion.proposed_longitude, suggestion.proposed_latitude)
    ) end,
    'locationPresent', suggestion.location_present,
    'currentStatus', garden.status,
    'proposedStatus', suggestion.proposed_status,
    'statusPresent', suggestion.status_present,
    'proposedNeeds', to_jsonb(suggestion.proposed_needs),
    'needsPresent', suggestion.needs_present,
    'plantsPresent', suggestion.plants_present,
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

create or replace function private.apply_approved_suggestion_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_point extensions.geography(Point, 4326);
begin
  if old.status <> 'aprobada' and new.status = 'aprobada' then
    if new.location_present then
      v_point := extensions.st_setsrid(
        extensions.st_makepoint(new.proposed_longitude, new.proposed_latitude), 4326
      )::extensions.geography;
      perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('garden-location-write')::bigint);
      if not exists (
        select 1 from public.service_areas as area
        where area.slug = 'madrid-municipio'
          and extensions.st_covers(area.geom, v_point::extensions.geometry)
      ) then
        raise exception using errcode = 'P0001', message = 'GARDEN_OUTSIDE_SERVICE_AREA';
      end if;
      if exists (
        select 1 from public.guerrilla_gardens as garden
        where garden.id <> new.garden_id
          and garden.deleted_at is null
          and garden.moderation <> 'rechazado'
          and extensions.st_dwithin(garden.geom, v_point, 25)
      ) then
        raise exception using errcode = 'P0001', message = 'GARDEN_TOO_CLOSE';
      end if;
    end if;

    update public.guerrilla_gardens
    set name = case when new.name_present then new.proposed_name else name end,
        geom = case when new.location_present then v_point else geom end,
        status = case when new.status_present then new.proposed_status else status end
    where id = new.garden_id;

    if new.needs_present then
      delete from public.garden_needs where garden_id = new.garden_id;
      insert into public.garden_needs (garden_id, need)
      select new.garden_id, value from unnest(new.proposed_needs) as value;
    end if;
  end if;
  return new;
end;
$$;

create trigger garden_suggestions_apply_fields
before update of status on public.garden_suggestions
for each row execute function private.apply_approved_suggestion_fields();

create or replace function private.apply_approved_suggestion_plants()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status <> 'aprobada' and new.status = 'aprobada' then
    if new.plants_present then
      delete from public.garden_plants where garden_id = new.garden_id;
    end if;
    if new.plants_present or exists (
      select 1 from public.garden_suggestion_plants where suggestion_id = new.id
    ) then
      insert into public.garden_plants (
      garden_id, taxon_id, scientific_name, common_name, rank, family,
      photo_url, photo_attribution, photo_license_code
      )
      select
        new.garden_id, plant.taxon_id, plant.scientific_name, plant.common_name,
        plant.rank, plant.family, plant.photo_url, plant.photo_attribution,
        plant.photo_license_code
      from public.garden_suggestion_plants as plant
      where plant.suggestion_id = new.id
      on conflict (garden_id, taxon_id) do update set
        scientific_name = excluded.scientific_name,
        common_name = excluded.common_name,
        rank = excluded.rank,
        family = excluded.family,
        photo_url = excluded.photo_url,
        photo_attribution = excluded.photo_attribution,
        photo_license_code = excluded.photo_license_code;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.create_garden_suggestion_v2(
  uuid, uuid, text, boolean, text, boolean, double precision, double precision,
  boolean, public.garden_status, boolean, text[], boolean, boolean, uuid[]
) from public, anon, authenticated;
grant execute on function public.create_garden_suggestion_v2(
  uuid, uuid, text, boolean, text, boolean, double precision, double precision,
  boolean, public.garden_status, boolean, text[], boolean, boolean, uuid[]
) to service_role;
