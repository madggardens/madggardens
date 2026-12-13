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
      ) order by photo.taken_on asc, linked.position asc)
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

revoke all on function public.get_garden_suggestion(uuid, uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.get_garden_suggestion(uuid, uuid, boolean)
  to service_role;
