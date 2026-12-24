create table private.achievement_visits (
  user_id uuid not null references auth.users(id) on delete cascade,
  garden_id uuid not null references public.guerrilla_gardens(id) on delete cascade,
  primary key (user_id, garden_id)
);

create table private.achievement_edits (
  user_id uuid not null references auth.users(id) on delete cascade,
  garden_id uuid not null,
  edited_at timestamptz not null default now(),
  rescued boolean not null,
  primary key (user_id, garden_id, edited_at)
);

create table private.user_achievements (
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_id text not null,
  read_at timestamptz,
  primary key (user_id, achievement_id)
);

create table private.featured_achievements (
  user_id uuid primary key,
  achievement_id text not null,
  foreign key (user_id, achievement_id)
    references private.user_achievements (user_id, achievement_id) on delete cascade
);

create index garden_comments_achievement_author_idx
  on public.garden_comments (author_id) where deleted_at is null;
create index garden_photos_achievement_owner_idx
  on public.garden_photos (owner_id) where owner_id is not null;

-- Existing edits cannot be attributed from updated_at alone (moderation also updates it).
create function public.update_owner_garden_v3(
  p_owner_id uuid,
  p_id uuid,
  p_name text default null,
  p_description text default null,
  p_description_present boolean default false,
  p_longitude double precision default null,
  p_latitude double precision default null,
  p_status public.garden_status default null,
  p_photo_ids uuid[] default null,
  p_needs text[] default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_previous_update timestamptz;
  v_result jsonb;
begin
  select updated_at into v_previous_update
  from public.guerrilla_gardens
  where id = p_id and created_by = p_owner_id and deleted_at is null
  for update;

  v_result := public.update_owner_garden_v2(
    p_owner_id, p_id, p_name, p_description, p_description_present,
    p_longitude, p_latitude, p_status, p_photo_ids
  );
  if (v_result->>'updated')::boolean then
    if p_needs is not null then
      perform public.replace_garden_needs(p_id, p_needs);
    end if;
    insert into private.achievement_edits (user_id, garden_id, rescued)
    values (p_owner_id, p_id, v_previous_update <= now() - interval '6 months')
    on conflict do nothing;
  end if;
  return v_result;
end;
$$;

create function private.achievement_metrics(p_user_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with owned as (
    select id, description, created_at from public.guerrilla_gardens
    where created_by = p_user_id and deleted_at is null
  ),
  suggestions as (
    select id, garden_id, status, created_at, reviewed_at from public.garden_suggestions
    where submitted_by = p_user_id
  ),
  edits as (
    select garden_id, edited_at, rescued from private.achievement_edits where user_id = p_user_id
    union all
    select garden_id, reviewed_at, false from suggestions where status = 'aprobada'
  ),
  photos as (
    select coalesce(photo.garden_id, suggestion.garden_id) as garden_id,
      photo.taken_on, photo.created_at
    from public.garden_photos photo
    left join public.garden_suggestion_photos link on link.photo_id = photo.id
    left join public.garden_suggestions suggestion on suggestion.id = link.suggestion_id
    where photo.owner_id = p_user_id and (photo.garden_id is not null or suggestion.id is not null)
  ),
  plant_contributions as (
    select plant.taxon_id
    from owned
    join public.garden_plants plant on plant.garden_id = owned.id
    where lower(plant.rank) = 'species'
      and not exists (
        select 1
        from public.garden_suggestions suggestion
        join public.garden_suggestion_plants proposed on proposed.suggestion_id = suggestion.id
        where suggestion.garden_id = owned.id and suggestion.status = 'aprobada'
          and suggestion.submitted_by is distinct from p_user_id
          and suggestion.reviewed_at <= plant.added_at
          and proposed.taxon_id = plant.taxon_id
      )
    union
    select plant.taxon_id
    from suggestions
    join public.garden_suggestion_plants plant on plant.suggestion_id = suggestions.id
    where suggestions.status = 'aprobada' and lower(plant.rank) = 'species'
  ),
  activity as (
    select (created_at at time zone 'Europe/Madrid')::date as day from owned
    union select (edited_at at time zone 'Europe/Madrid')::date from edits
    union select (created_at at time zone 'Europe/Madrid')::date from photos
  ),
  seasons as (
    -- March, June and September begin the next season. December counts as winter of its own year.
    select extract(year from day) as year,
      count(distinct (extract(month from day)::int % 12) / 3) as total
    from activity
    group by 1
  )
  select jsonb_build_object(
    'gardens', (select count(*) from owned),
    'photos', (select count(*) from photos),
    'edits', (select count(distinct garden_id) from edits),
    'visits', (select count(*) from private.achievement_visits where user_id = p_user_id),
    'comments', (select count(*) from public.garden_comments where author_id = p_user_id and deleted_at is null),
    'days', (select count(*) from activity),
    'complete', (select count(*) from owned where nullif(btrim(description), '') is not null
      and exists (select 1 from public.garden_photos photo where photo.garden_id = owned.id)
      and exists (select 1 from public.garden_plants plant where plant.garden_id = owned.id and lower(plant.rank) = 'species')),
    'species', (select count(*) from plant_contributions),
    'suggestions', (select count(*) from suggestions),
    'approved', (select count(*) from suggestions where status = 'aprobada'),
    'photoGardens', (select count(distinct garden_id) from photos),
    'photoHistory', (select count(*) from (
      select garden_id from photos group by garden_id having count(distinct taken_on) >= 2
    ) as documented),
    'seasons', (select coalesce(max(total), 0) from seasons),
    'rescues', (select count(*) from edits where rescued)
  );
$$;

create function public.sync_achievements(p_user_id uuid, p_catalog jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_metrics jsonb := private.achievement_metrics(p_user_id);
begin
  insert into private.user_achievements (user_id, achievement_id)
  select p_user_id, entry.id
  from jsonb_to_recordset(p_catalog) as entry(id text, metric text, target integer)
  where (v_metrics->>entry.metric)::integer >= entry.target
  on conflict do nothing;

  return jsonb_build_object(
    'metrics', v_metrics,
    'awards', coalesce((
      select jsonb_object_agg(achievement_id, read_at is null)
      from private.user_achievements where user_id = p_user_id
    ), '{}'::jsonb),
    'featured', (select achievement_id from private.featured_achievements where user_id = p_user_id)
  );
end;
$$;

create function public.visit_garden_for_achievements(p_user_id uuid, p_garden_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with recorded as (
    insert into private.achievement_visits (user_id, garden_id)
    select p_user_id, id from public.guerrilla_gardens
    where id = p_garden_id and deleted_at is null and moderation = 'aprobado'
    on conflict do nothing
    returning 1
  )
  select exists (select 1 from recorded);
$$;

create function public.feature_achievement(p_user_id uuid, p_achievement_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_achievement_id is null then
    delete from private.featured_achievements where user_id = p_user_id;
    return true;
  end if;

  insert into private.featured_achievements (user_id, achievement_id)
  select user_id, achievement_id from private.user_achievements
  where user_id = p_user_id and achievement_id = p_achievement_id
  on conflict (user_id) do update set achievement_id = excluded.achievement_id;
  return found;
end;
$$;

create function public.read_achievement_notices(p_user_id uuid, p_ids text[])
returns void
language sql
security definer
set search_path = ''
as $$
  update private.user_achievements set read_at = now()
  where user_id = p_user_id and achievement_id = any (p_ids) and read_at is null;
$$;

create function public.get_featured_achievements(p_user_ids uuid[])
returns table (user_id uuid, achievement_id text)
language sql
stable
security definer
set search_path = ''
as $$
  select featured.user_id, featured.achievement_id from private.featured_achievements featured
  where featured.user_id = any (p_user_ids);
$$;

revoke all on function public.update_owner_garden_v3(uuid, uuid, text, text, boolean, double precision, double precision, public.garden_status, uuid[], text[]),
  public.sync_achievements(uuid, jsonb), public.visit_garden_for_achievements(uuid, uuid),
  public.feature_achievement(uuid, text), public.read_achievement_notices(uuid, text[]),
  public.get_featured_achievements(uuid[])
from public, anon, authenticated;

grant execute on function public.update_owner_garden_v3(uuid, uuid, text, text, boolean, double precision, double precision, public.garden_status, uuid[], text[]),
  public.sync_achievements(uuid, jsonb), public.visit_garden_for_achievements(uuid, uuid),
  public.feature_achievement(uuid, text), public.read_achievement_notices(uuid, text[]),
  public.get_featured_achievements(uuid[])
to service_role;
