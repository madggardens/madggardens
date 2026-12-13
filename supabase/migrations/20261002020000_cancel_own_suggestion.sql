create function public.cancel_garden_suggestion(
  p_id uuid,
  p_actor_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.suggestion_status;
  v_submitted_by uuid;
  v_original_paths text[];
begin
  select status, submitted_by
  into v_status, v_submitted_by
  from public.garden_suggestions
  where id = p_id
  for update;

  if not found or v_submitted_by is distinct from p_actor_id then
    raise exception using errcode = '42501', message = 'SUGGESTION_CANCEL_FORBIDDEN';
  end if;
  if v_status <> 'pendiente' then
    raise exception using errcode = 'P0001', message = 'SUGGESTION_NOT_CANCELLABLE';
  end if;

  select coalesce(array_agg(photo.original_path), '{}'::text[])
  into v_original_paths
  from public.garden_suggestion_photos as linked
  join public.garden_photos as photo on photo.id = linked.photo_id
  where linked.suggestion_id = p_id;

  delete from public.garden_photos
  where id in (
    select photo_id
    from public.garden_suggestion_photos
    where suggestion_id = p_id
  );

  delete from public.garden_suggestions where id = p_id;

  return jsonb_build_object('originalPaths', to_jsonb(v_original_paths));
end;
$$;

revoke all on function public.cancel_garden_suggestion(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.cancel_garden_suggestion(uuid, uuid)
  to service_role;
