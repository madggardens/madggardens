create table public.garden_plants (
  garden_id uuid not null references public.guerrilla_gardens(id) on delete cascade,
  taxon_id bigint not null check (taxon_id > 0),
  scientific_name text not null check (char_length(btrim(scientific_name)) between 1 and 200),
  common_name text check (common_name is null or char_length(btrim(common_name)) between 1 and 200),
  rank text not null check (char_length(btrim(rank)) between 1 and 50),
  family text check (family is null or char_length(btrim(family)) between 1 and 200),
  added_at timestamptz not null default now(),
  primary key (garden_id, taxon_id)
);

create table public.garden_suggestion_plants (
  suggestion_id uuid not null references public.garden_suggestions(id) on delete cascade,
  taxon_id bigint not null check (taxon_id > 0),
  scientific_name text not null check (char_length(btrim(scientific_name)) between 1 and 200),
  common_name text check (common_name is null or char_length(btrim(common_name)) between 1 and 200),
  rank text not null check (char_length(btrim(rank)) between 1 and 50),
  family text check (family is null or char_length(btrim(family)) between 1 and 200),
  primary key (suggestion_id, taxon_id)
);

create index garden_plants_garden_idx on public.garden_plants (garden_id, scientific_name);
create index garden_suggestion_plants_suggestion_idx
  on public.garden_suggestion_plants (suggestion_id, scientific_name);

alter table public.garden_plants enable row level security;
alter table public.garden_suggestion_plants enable row level security;
revoke all on table public.garden_plants from public, anon, authenticated;
revoke all on table public.garden_suggestion_plants from public, anon, authenticated;
grant all on table public.garden_plants to service_role;
grant all on table public.garden_suggestion_plants to service_role;

create function public.replace_garden_plants(p_garden_id uuid, p_plants jsonb)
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
  from pg_catalog.jsonb_to_recordset(coalesce(p_plants, '[]'::jsonb)) as plant(
    taxon_id bigint,
    scientific_name text,
    common_name text,
    rank text,
    family text
  );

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
    garden_id, taxon_id, scientific_name, common_name, rank, family
  )
  select
    p_garden_id,
    plant.taxon_id,
    btrim(plant.scientific_name),
    nullif(btrim(plant.common_name), ''),
    btrim(plant.rank),
    nullif(btrim(plant.family), '')
  from pg_catalog.jsonb_to_recordset(coalesce(p_plants, '[]'::jsonb)) as plant(
    taxon_id bigint,
    scientific_name text,
    common_name text,
    rank text,
    family text
  );
  return true;
end;
$$;

create function public.add_garden_suggestion_plants(p_suggestion_id uuid, p_plants jsonb)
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
  from pg_catalog.jsonb_to_recordset(coalesce(p_plants, '[]'::jsonb)) as plant(
    taxon_id bigint,
    scientific_name text,
    common_name text,
    rank text,
    family text
  );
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
    suggestion_id, taxon_id, scientific_name, common_name, rank, family
  )
  select
    p_suggestion_id,
    plant.taxon_id,
    btrim(plant.scientific_name),
    nullif(btrim(plant.common_name), ''),
    btrim(plant.rank),
    nullif(btrim(plant.family), '')
  from pg_catalog.jsonb_to_recordset(coalesce(p_plants, '[]'::jsonb)) as plant(
    taxon_id bigint,
    scientific_name text,
    common_name text,
    rank text,
    family text
  )
  on conflict (suggestion_id, taxon_id) do update set
    scientific_name = excluded.scientific_name,
    common_name = excluded.common_name,
    rank = excluded.rank,
    family = excluded.family;
  return true;
end;
$$;

create function public.create_garden_plant_suggestion(
  p_garden_id uuid,
  p_submitted_by uuid,
  p_plants jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_suggestion_id uuid;
  v_count integer;
  v_distinct_count integer;
begin
  if p_submitted_by is null then
    raise exception using errcode = '22023', message = 'USER_REQUIRED';
  end if;
  select count(*)::integer, count(distinct plant.taxon_id)::integer
  into v_count, v_distinct_count
  from pg_catalog.jsonb_to_recordset(coalesce(p_plants, '[]'::jsonb)) as plant(
    taxon_id bigint,
    scientific_name text,
    common_name text,
    rank text,
    family text
  );
  if v_count < 1 or v_count > 10 or v_count <> v_distinct_count then
    raise exception using errcode = '22023', message = 'INVALID_PLANTS';
  end if;
  perform 1
  from public.guerrilla_gardens
  where id = p_garden_id and deleted_at is null and moderation = 'aprobado'
  for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'GARDEN_NOT_PUBLIC';
  end if;
  if exists (
    select 1 from public.garden_suggestions
    where garden_id = p_garden_id
      and submitted_by = p_submitted_by
      and status in ('pendiente', 'procesando')
  ) then
    raise exception using errcode = 'P0001', message = 'SUGGESTION_ALREADY_PENDING';
  end if;

  insert into public.garden_suggestions (garden_id, submitted_by)
  values (p_garden_id, p_submitted_by)
  returning id into v_suggestion_id;

  perform public.add_garden_suggestion_plants(v_suggestion_id, p_plants);
  return v_suggestion_id;
end;
$$;

create function public.get_garden_plants(p_garden_id uuid)
returns table (
  taxon_id bigint,
  scientific_name text,
  common_name text,
  rank text,
  family text
)
language sql
stable
security definer
set search_path = ''
as $$
  select plant.taxon_id, plant.scientific_name, plant.common_name, plant.rank, plant.family
  from public.garden_plants as plant
  where plant.garden_id = p_garden_id
  order by coalesce(plant.common_name, plant.scientific_name), plant.scientific_name;
$$;

create function public.get_suggestion_plants(p_suggestion_id uuid)
returns table (
  taxon_id bigint,
  scientific_name text,
  common_name text,
  rank text,
  family text
)
language sql
stable
security definer
set search_path = ''
as $$
  select plant.taxon_id, plant.scientific_name, plant.common_name, plant.rank, plant.family
  from public.garden_suggestion_plants as plant
  where plant.suggestion_id = p_suggestion_id
  order by coalesce(plant.common_name, plant.scientific_name), plant.scientific_name;
$$;

create function private.apply_approved_suggestion_plants()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status <> 'aprobada' and new.status = 'aprobada' then
    insert into public.garden_plants (
      garden_id, taxon_id, scientific_name, common_name, rank, family
    )
    select
      new.garden_id,
      plant.taxon_id,
      plant.scientific_name,
      plant.common_name,
      plant.rank,
      plant.family
    from public.garden_suggestion_plants as plant
    where plant.suggestion_id = new.id
    on conflict (garden_id, taxon_id) do update set
      scientific_name = excluded.scientific_name,
      common_name = excluded.common_name,
      rank = excluded.rank,
      family = excluded.family;
  end if;
  return new;
end;
$$;

create trigger garden_suggestions_apply_plants
before update of status on public.garden_suggestions
for each row execute function private.apply_approved_suggestion_plants();

revoke all on function public.replace_garden_plants(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.add_garden_suggestion_plants(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.create_garden_plant_suggestion(uuid, uuid, jsonb)
  from public, anon, authenticated;
revoke all on function public.get_garden_plants(uuid) from public, anon, authenticated;
revoke all on function public.get_suggestion_plants(uuid) from public, anon, authenticated;
grant execute on function public.replace_garden_plants(uuid, jsonb) to service_role;
grant execute on function public.add_garden_suggestion_plants(uuid, jsonb) to service_role;
grant execute on function public.create_garden_plant_suggestion(uuid, uuid, jsonb) to service_role;
grant execute on function public.get_garden_plants(uuid) to service_role;
grant execute on function public.get_suggestion_plants(uuid) to service_role;
