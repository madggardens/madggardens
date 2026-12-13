begin;

select plan(24);

insert into auth.users (id, email)
values
  ('91000000-0000-4000-8000-000000000001', 'suggestion-admin@example.test'),
  ('91000000-0000-4000-8000-000000000002', 'suggestion-owner@example.test'),
  ('91000000-0000-4000-8000-000000000003', 'suggestion-neighbour@example.test');

insert into public.guerrilla_gardens (
  id, name, description, geom, status, moderation, created_by, moderated_by, moderated_at
)
values (
  '91000000-0000-4000-8000-000000000010',
  'Jardín con sugerencias',
  'Descripción original',
  extensions.st_setsrid(extensions.st_makepoint(-3.69, 40.42), 4326)::extensions.geography,
  'plantado',
  'aprobado',
  '91000000-0000-4000-8000-000000000002',
  '91000000-0000-4000-8000-000000000001',
  statement_timestamp()
);

insert into public.garden_photos (
  id, garden_id, owner_id, original_path, public_path, thumbnail_path,
  mime_type, size_bytes, position, status, upload_expires_at, published_at
)
values (
  '91000000-0000-4000-8000-000000000020',
  '91000000-0000-4000-8000-000000000010',
  '91000000-0000-4000-8000-000000000002',
  'owner/original.jpg',
  'garden/original/image.webp',
  'garden/original/thumbnail.webp',
  'image/jpeg', 100, 0, 'publicada', statement_timestamp() + interval '1 hour', statement_timestamp()
);

insert into public.garden_photos (
  id, owner_id, original_path, mime_type, size_bytes, upload_expires_at
)
values (
  '91000000-0000-4000-8000-000000000021',
  '91000000-0000-4000-8000-000000000003',
  'neighbour/suggestion.jpg',
  'image/jpeg', 100, statement_timestamp() + interval '1 hour'
);

create temporary table suggestion_one as
select public.create_garden_suggestion(
  '91000000-0000-4000-8000-000000000010',
  '91000000-0000-4000-8000-000000000003',
  'Descripción propuesta por una vecina',
  true,
  array['91000000-0000-4000-8000-000000000021'::uuid]
) as id;

select is(
  (select moderation::text from public.guerrilla_gardens where id = '91000000-0000-4000-8000-000000000010'),
  'aprobado',
  'a pending suggestion keeps the garden published'
);

select is(
  (select description from public.guerrilla_gardens where id = '91000000-0000-4000-8000-000000000010'),
  'Descripción original',
  'a pending suggestion does not change the public description'
);

select is(
  (
    select count(*)::integer
    from public.list_reviewable_suggestions('91000000-0000-4000-8000-000000000002', false, 50)
    where id = (select id from suggestion_one)
  ),
  1,
  'the garden owner can list pending suggestions'
);

select throws_ok(
  format(
    $$ select public.begin_suggestion_approval('%s', '91000000-0000-4000-8000-000000000003', false) $$,
    (select id from suggestion_one)
  ),
  '42501',
  'SUGGESTION_REVIEW_FORBIDDEN',
  'the suggestion author cannot review a garden they do not own'
);

update public.guerrilla_gardens
set created_by = null
where id = '91000000-0000-4000-8000-000000000010';

select is(
  public.get_garden_suggestion(
    (select id from suggestion_one),
    '91000000-0000-4000-8000-000000000003',
    false
  )->>'canReview',
  'false',
  'a suggestion on a garden without an owner returns a boolean review permission'
);

update public.guerrilla_gardens
set created_by = '91000000-0000-4000-8000-000000000002'
where id = '91000000-0000-4000-8000-000000000010';

select is(
  jsonb_array_length(public.begin_suggestion_approval(
    (select id from suggestion_one),
    '91000000-0000-4000-8000-000000000002',
    false
  )->'photos'),
  1,
  'the owner can begin approval with the proposed photo'
);

select ok(
  public.complete_suggestion_approval(
    (select id from suggestion_one),
    '91000000-0000-4000-8000-000000000002',
    '91000000-0000-4000-8000-000000000030',
    array['91000000-0000-4000-8000-000000000021'::uuid],
    array['garden/suggestion/image.webp'],
    array['garden/suggestion/thumbnail.webp']
  ),
  'the owner can approve a suggestion'
);

select is(
  (select description from public.guerrilla_gardens where id = '91000000-0000-4000-8000-000000000010'),
  'Descripción propuesta por una vecina',
  'approval applies the proposed description'
);

select is(
  (select count(*)::integer from public.garden_photos where garden_id = '91000000-0000-4000-8000-000000000010' and status = 'publicada'),
  2,
  'approval adds the photo without replacing existing photos'
);

select is(
  (select status::text from public.garden_suggestions where id = (select id from suggestion_one)),
  'aprobada',
  'the accepted suggestion keeps its history'
);

select is(
  (select action from public.admin_audit_log where suggestion_id = (select id from suggestion_one)),
  'suggestion_approve',
  'suggestion approval is audited'
);

create temporary table suggestion_two as
select public.create_garden_suggestion(
  '91000000-0000-4000-8000-000000000010',
  '91000000-0000-4000-8000-000000000003',
  'Otra descripción',
  true,
  '{}'::uuid[]
) as id;

select is(
  jsonb_array_length(public.reject_garden_suggestion(
    (select id from suggestion_two),
    '91000000-0000-4000-8000-000000000001',
    true,
    '91000000-0000-4000-8000-000000000031',
    'No refleja el estado actual del jardín.'
  )->'originalPaths'),
  0,
  'an admin can reject a suggestion without photos'
);

select is(
  (select status::text from public.garden_suggestions where id = (select id from suggestion_two)),
  'rechazada',
  'the rejected suggestion keeps its moderation result'
);

create temporary table suggestion_to_cancel as
select public.create_garden_suggestion(
  '91000000-0000-4000-8000-000000000010',
  '91000000-0000-4000-8000-000000000003',
  'Sugerencia enviada por error',
  true,
  '{}'::uuid[]
) as id;

select throws_ok(
  format(
    $$ select public.cancel_garden_suggestion('%s', '91000000-0000-4000-8000-000000000002') $$,
    (select id from suggestion_to_cancel)
  ),
  '42501',
  'SUGGESTION_CANCEL_FORBIDDEN',
  'the garden owner cannot cancel another user suggestion'
);

select is(
  jsonb_array_length(public.cancel_garden_suggestion(
    (select id from suggestion_to_cancel),
    '91000000-0000-4000-8000-000000000003'
  )->'originalPaths'),
  0,
  'the suggestion author can cancel a pending suggestion'
);

select is(
  (select count(*)::integer from public.garden_suggestions where id = (select id from suggestion_to_cancel)),
  0,
  'cancelling removes the pending suggestion'
);

select ok(
  public.update_admin_garden(
    '91000000-0000-4000-8000-000000000001',
    '91000000-0000-4000-8000-000000000032',
    '91000000-0000-4000-8000-000000000010',
    'Jardín actualizado',
    'Descripción corregida por administración',
    true,
    null,
    null,
    'en_proceso'
  ),
  'an admin can update an existing garden'
);

select is(
  (select name from public.guerrilla_gardens where id = '91000000-0000-4000-8000-000000000010'),
  'Jardín actualizado',
  'the admin update changes garden content'
);

select is(
  (select moderation::text from public.guerrilla_gardens where id = '91000000-0000-4000-8000-000000000010'),
  'aprobado',
  'an admin update preserves publication state'
);

select is(
  (
    select count(*)::integer
    from public.list_admin_gardens(null, 50, null, null)
    where id = '91000000-0000-4000-8000-000000000010'
  ),
  1,
  'the all-gardens admin listing includes approved gardens'
);

select ok(
  public.soft_delete_admin_garden(
    '91000000-0000-4000-8000-000000000001',
    '91000000-0000-4000-8000-000000000033',
    '91000000-0000-4000-8000-000000000010'
  ),
  'an admin can soft-delete a garden'
);

select ok(
  (select deleted_at is not null from public.guerrilla_gardens where id = '91000000-0000-4000-8000-000000000010'),
  'the deleted garden is retained for audit purposes'
);

select is(
  (
    select count(*)::integer
    from public.list_public_gardens(-3.70, 40.41, -3.68, 40.43)
    where id = '91000000-0000-4000-8000-000000000010'
  ),
  0,
  'a soft-deleted garden disappears from the public map'
);

select is(
  (select action from public.admin_audit_log where request_id = '91000000-0000-4000-8000-000000000033'),
  'admin_delete',
  'admin deletion is audited'
);

select * from finish();

rollback;
