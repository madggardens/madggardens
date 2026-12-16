create or replace function public.report_garden_comment(p_comment_id uuid, p_reported_by uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.garden_comments
    where id = p_comment_id and author_id = p_reported_by and deleted_at is null
  ) then
    raise exception using errcode = 'P0001', message = 'SELF_REPORT';
  end if;
  if not exists (
    select 1
    from public.garden_comments as comment
    join public.guerrilla_gardens as garden on garden.id = comment.garden_id
    where comment.id = p_comment_id and comment.deleted_at is null
      and garden.deleted_at is null and garden.moderation = 'aprobado'
  ) then
    return false;
  end if;
  insert into public.garden_comment_reports (comment_id, reported_by)
  values (p_comment_id, p_reported_by)
  on conflict (comment_id, reported_by) do update set
    created_at = case
      when garden_comment_reports.resolved_at is null then garden_comment_reports.created_at
      else excluded.created_at
    end,
    resolved_at = null,
    resolved_by = null,
    resolution = null;
  return true;
end;
$$;
