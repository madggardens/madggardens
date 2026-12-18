create table public.app_suggestions (
  id uuid primary key default gen_random_uuid(),
  submitted_by uuid references auth.users(id) on delete set null,
  category text not null check (category in ('feature', 'usability', 'accessibility', 'other')),
  title text not null check (
    title = btrim(title) and char_length(title) between 3 and 120 and title !~ '[[:cntrl:]]'
  ),
  body text not null check (
    body = btrim(body) and char_length(body) between 10 and 3000
  ),
  created_at timestamptz not null default now()
);

create index app_suggestions_created_idx on public.app_suggestions (created_at desc, id desc);

alter table public.app_suggestions enable row level security;
revoke all on table public.app_suggestions from public, anon, authenticated;
grant all on table public.app_suggestions to service_role;

create function public.create_app_suggestion(
  p_submitted_by uuid,
  p_category text,
  p_title text,
  p_body text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.app_suggestions (submitted_by, category, title, body)
  values (p_submitted_by, p_category, btrim(p_title), btrim(p_body))
  returning id into v_id;
  return v_id;
end;
$$;

create function public.list_app_suggestions(p_limit integer default 100)
returns table (
  id uuid,
  submitted_by uuid,
  author_nickname text,
  author_email text,
  category text,
  title text,
  body text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    suggestion.id,
    suggestion.submitted_by,
    profile.nickname,
    author.email::text,
    suggestion.category,
    suggestion.title,
    suggestion.body,
    suggestion.created_at
  from public.app_suggestions as suggestion
  left join public.user_profiles as profile on profile.user_id = suggestion.submitted_by
  left join auth.users as author on author.id = suggestion.submitted_by
  order by suggestion.created_at desc, suggestion.id desc
  limit least(greatest(coalesce(p_limit, 100), 1), 100);
$$;

revoke all on function public.create_app_suggestion(uuid, text, text, text)
  from public, anon, authenticated;
revoke all on function public.list_app_suggestions(integer)
  from public, anon, authenticated;
grant execute on function public.create_app_suggestion(uuid, text, text, text) to service_role;
grant execute on function public.list_app_suggestions(integer) to service_role;
