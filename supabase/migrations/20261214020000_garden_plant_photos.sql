alter table public.garden_plants
  add column if not exists photo_url text,
  add column if not exists photo_attribution text,
  add column if not exists photo_license_code text;

alter table public.garden_suggestion_plants
  add column if not exists photo_url text,
  add column if not exists photo_attribution text,
  add column if not exists photo_license_code text;

alter table public.garden_plants
  add constraint garden_plants_photo_metadata_check check (
    (photo_url is null and photo_attribution is null and photo_license_code is null)
    or (
      photo_url like 'https://%'
      and char_length(btrim(photo_attribution)) between 1 and 500
      and char_length(btrim(photo_license_code)) between 1 and 50
    )
  );

alter table public.garden_suggestion_plants
  add constraint garden_suggestion_plants_photo_metadata_check check (
    (photo_url is null and photo_attribution is null and photo_license_code is null)
    or (
      photo_url like 'https://%'
      and char_length(btrim(photo_attribution)) between 1 and 500
      and char_length(btrim(photo_license_code)) between 1 and 50
    )
  );

create or replace function public.replace_garden_plants(p_garden_id uuid, p_plants jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_distinct_count integer;
begin
  if jsonb_typeof(coalesce(p_plants, '[]'::jsonb)) <> 'array' then
    raise exception using errcode = '22023', message = 'INVALID_PLANTS';
  end if;

  select count(*)::integer, count(distinct plant.taxon_id)::integer
  into v_count, v_distinct_count
  from pg_catalog.jsonb_to_recordset(coalesce(p_plants, '[]'::jsonb)) as plant(taxon_id bigint);

  if v_count > 30 or v_count <> v_distinct_count then
    raise exception using errcode = '22023', message = 'INVALID_PLANTS';
  end if;
  if not exists (
    select 1 from public.guerrilla_gardens
    where id = p_garden_id and deleted_at is null
  ) then
    return false;
  end if;

  delete from public.garden_plants where garden_id = p_garden_id;
  insert into public.garden_plants (
    garden_id, taxon_id, scientific_name, common_name, rank, family,
    photo_url, photo_attribution, photo_license_code
  )
  select
    p_garden_id,
    plant.taxon_id,
    btrim(plant.scientific_name),
    nullif(btrim(plant.common_name), ''),
    btrim(plant.rank),
    nullif(btrim(plant.family), ''),
    nullif(btrim(plant.photo_url), ''),
    nullif(btrim(plant.photo_attribution), ''),
    nullif(btrim(plant.photo_license_code), '')
  from pg_catalog.jsonb_to_recordset(coalesce(p_plants, '[]'::jsonb)) as plant(
    taxon_id bigint,
    scientific_name text,
    common_name text,
    rank text,
    family text,
    photo_url text,
    photo_attribution text,
    photo_license_code text
  );
  return true;
end;
$$;

create or replace function public.add_garden_suggestion_plants(
  p_suggestion_id uuid,
  p_plants jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_distinct_count integer;
begin
  if jsonb_typeof(coalesce(p_plants, '[]'::jsonb)) <> 'array' then
    raise exception using errcode = '22023', message = 'INVALID_PLANTS';
  end if;
  select count(*)::integer, count(distinct plant.taxon_id)::integer
  into v_count, v_distinct_count
  from pg_catalog.jsonb_to_recordset(coalesce(p_plants, '[]'::jsonb)) as plant(taxon_id bigint);
  if v_count > 10 or v_count <> v_distinct_count then
    raise exception using errcode = '22023', message = 'INVALID_PLANTS';
  end if;
  if not exists (
    select 1 from public.garden_suggestions
    where id = p_suggestion_id and status = 'pendiente'
  ) then
    return false;
  end if;
  insert into public.garden_suggestion_plants (
    suggestion_id, taxon_id, scientific_name, common_name, rank, family,
    photo_url, photo_attribution, photo_license_code
  )
  select
    p_suggestion_id,
    plant.taxon_id,
    btrim(plant.scientific_name),
    nullif(btrim(plant.common_name), ''),
    btrim(plant.rank),
    nullif(btrim(plant.family), ''),
    nullif(btrim(plant.photo_url), ''),
    nullif(btrim(plant.photo_attribution), ''),
    nullif(btrim(plant.photo_license_code), '')
  from pg_catalog.jsonb_to_recordset(coalesce(p_plants, '[]'::jsonb)) as plant(
    taxon_id bigint,
    scientific_name text,
    common_name text,
    rank text,
    family text,
    photo_url text,
    photo_attribution text,
    photo_license_code text
  )
  on conflict (suggestion_id, taxon_id) do update set
    scientific_name = excluded.scientific_name,
    common_name = excluded.common_name,
    rank = excluded.rank,
    family = excluded.family,
    photo_url = excluded.photo_url,
    photo_attribution = excluded.photo_attribution,
    photo_license_code = excluded.photo_license_code;
  return true;
end;
$$;

drop function public.get_garden_plants(uuid);
create function public.get_garden_plants(p_garden_id uuid)
returns table (
  taxon_id bigint,
  scientific_name text,
  common_name text,
  rank text,
  family text,
  photo_url text,
  photo_attribution text,
  photo_license_code text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    plant.taxon_id,
    plant.scientific_name,
    plant.common_name,
    plant.rank,
    plant.family,
    plant.photo_url,
    plant.photo_attribution,
    plant.photo_license_code
  from public.garden_plants as plant
  where plant.garden_id = p_garden_id
  order by coalesce(plant.common_name, plant.scientific_name), plant.scientific_name;
$$;

drop function public.get_suggestion_plants(uuid);
create function public.get_suggestion_plants(p_suggestion_id uuid)
returns table (
  taxon_id bigint,
  scientific_name text,
  common_name text,
  rank text,
  family text,
  photo_url text,
  photo_attribution text,
  photo_license_code text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    plant.taxon_id,
    plant.scientific_name,
    plant.common_name,
    plant.rank,
    plant.family,
    plant.photo_url,
    plant.photo_attribution,
    plant.photo_license_code
  from public.garden_suggestion_plants as plant
  where plant.suggestion_id = p_suggestion_id
  order by coalesce(plant.common_name, plant.scientific_name), plant.scientific_name;
$$;

create or replace function private.apply_approved_suggestion_plants()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status <> 'aprobada' and new.status = 'aprobada' then
    insert into public.garden_plants (
      garden_id, taxon_id, scientific_name, common_name, rank, family,
      photo_url, photo_attribution, photo_license_code
    )
    select
      new.garden_id,
      plant.taxon_id,
      plant.scientific_name,
      plant.common_name,
      plant.rank,
      plant.family,
      plant.photo_url,
      plant.photo_attribution,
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
  return new;
end;
$$;

revoke all on function public.get_garden_plants(uuid) from public, anon, authenticated;
revoke all on function public.get_suggestion_plants(uuid) from public, anon, authenticated;
grant execute on function public.get_garden_plants(uuid) to service_role;
grant execute on function public.get_suggestion_plants(uuid) to service_role;
