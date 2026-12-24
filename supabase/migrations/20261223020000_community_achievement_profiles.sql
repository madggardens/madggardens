create function public.get_community_achievement_profile(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'nickname', profile.nickname,
    'featured', featured.achievement_id,
    'awards', coalesce((
      select jsonb_agg(achievement_id)
      from private.user_achievements where user_id = profile.user_id
    ), '[]'::jsonb)
  )
  from public.user_profiles profile
  left join private.featured_achievements featured on featured.user_id = profile.user_id
  where profile.user_id = p_user_id;
$$;

revoke all on function public.get_community_achievement_profile(uuid) from public, anon, authenticated;
grant execute on function public.get_community_achievement_profile(uuid) to service_role;
