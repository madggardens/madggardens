create table public.garden_needs (
  garden_id uuid not null references public.guerrilla_gardens(id) on delete cascade,
  need text not null check (
    need in ('summer_watering', 'weed_removal', 'waste_cleanup', 'new_plants')
  ),
  added_at timestamptz not null default now(),
  primary key (garden_id, need)
);

create index garden_needs_garden_idx on public.garden_needs (garden_id);

alter table public.garden_needs enable row level security;
revoke all on table public.garden_needs from public, anon, authenticated;
grant all on table public.garden_needs to service_role;

create function public.replace_garden_needs(p_garden_id uuid, p_needs text[])
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  select count(distinct value)::integer into v_count
  from unnest(coalesce(p_needs, '{}'::text[])) as value;

  if cardinality(coalesce(p_needs, '{}'::text[])) > 4
    or v_count <> cardinality(coalesce(p_needs, '{}'::text[]))
    or exists (
      select 1
      from unnest(coalesce(p_needs, '{}'::text[])) as value
      where value not in ('summer_watering', 'weed_removal', 'waste_cleanup', 'new_plants')
    )
  then
    raise exception using errcode = '22023', message = 'INVALID_GARDEN_NEEDS';
  end if;

  if not exists (
    select 1 from public.guerrilla_gardens
    where id = p_garden_id and deleted_at is null
  ) then
    return false;
  end if;

  delete from public.garden_needs where garden_id = p_garden_id;
  insert into public.garden_needs (garden_id, need)
  select p_garden_id, value
  from unnest(coalesce(p_needs, '{}'::text[])) as value;
  return true;
end;
$$;

create function public.get_garden_needs(p_garden_id uuid)
returns table (need text)
language sql
stable
security definer
set search_path = ''
as $$
  select garden_need.need
  from public.garden_needs as garden_need
  where garden_need.garden_id = p_garden_id
  order by array_position(
    array['summer_watering', 'weed_removal', 'waste_cleanup', 'new_plants'],
    garden_need.need
  );
$$;

revoke all on function public.replace_garden_needs(uuid, text[]) from public, anon, authenticated;
revoke all on function public.get_garden_needs(uuid) from public, anon, authenticated;
grant execute on function public.replace_garden_needs(uuid, text[]) to service_role;
grant execute on function public.get_garden_needs(uuid) to service_role;
