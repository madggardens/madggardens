create function public.update_owner_garden_v4(
  p_owner_id uuid,
  p_id uuid,
  p_name text default null,
  p_description text default null,
  p_description_present boolean default false,
  p_longitude double precision default null,
  p_latitude double precision default null,
  p_status public.garden_status default null,
  p_photo_ids uuid[] default null,
  p_needs text[] default null,
  p_plants jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  v_result := public.update_owner_garden_v3(
    p_owner_id, p_id, p_name, p_description, p_description_present,
    p_longitude, p_latitude, p_status, p_photo_ids, p_needs
  );
  if (v_result->>'updated')::boolean and p_plants is not null then
    perform public.replace_garden_plants(p_id, p_plants);
  end if;
  return v_result;
end;
$$;

revoke all on function public.update_owner_garden_v4(uuid, uuid, text, text, boolean, double precision, double precision, public.garden_status, uuid[], text[], jsonb) from public, anon, authenticated;
grant execute on function public.update_owner_garden_v4(uuid, uuid, text, text, boolean, double precision, double precision, public.garden_status, uuid[], text[], jsonb) to service_role;
