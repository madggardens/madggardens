begin;
select plan(12);

insert into auth.users (id, email)
values
  ('95000000-0000-4000-8000-000000000001', 'comments-owner@example.test'),
  ('95000000-0000-4000-8000-000000000002', 'comments-neighbour@example.test'),
  ('95000000-0000-4000-8000-000000000003', 'comments-reporter@example.test');

insert into public.guerrilla_gardens (
  id, name, geom, status, moderation, created_by, moderated_by, moderated_at
) values (
  '95000000-0000-4000-8000-000000000010',
  'Jardín comentado',
  extensions.st_setsrid(extensions.st_makepoint(-3.71, 40.42), 4326)::extensions.geography,
  'plantado',
  'aprobado',
  '95000000-0000-4000-8000-000000000001',
  '95000000-0000-4000-8000-000000000001',
  statement_timestamp()
);

select is(
  public.set_user_nickname('95000000-0000-4000-8000-000000000002', 'Vecina Verde'),
  'Vecina Verde',
  'a user can choose a nickname'
);

create temporary table created_comment as
select public.create_garden_comment(
  '95000000-0000-4000-8000-000000000010',
  '95000000-0000-4000-8000-000000000002',
  'He regado el jardín esta mañana.'
) as id;

select ok((select id is not null from created_comment), 'a registered user can comment');

select is(
  (
    select body from public.list_garden_comments(
      '95000000-0000-4000-8000-000000000010',
      '95000000-0000-4000-8000-000000000003', false
    ) limit 1
  ),
  'He regado el jardín esta mañana.',
  'the comment is visible on the garden'
);

select is(
  public.set_user_nickname('95000000-0000-4000-8000-000000000002', 'Barrio Botánico'),
  'Barrio Botánico',
  'the author can change the nickname'
);

select is(
  (
    select nickname from public.list_garden_comments(
      '95000000-0000-4000-8000-000000000010',
      '95000000-0000-4000-8000-000000000003', false
    ) limit 1
  ),
  'Barrio Botánico',
  'the updated nickname propagates to existing comments'
);

select ok(
  public.report_garden_comment(
    (select id from created_comment),
    '95000000-0000-4000-8000-000000000003'
  ),
  'another user can report a comment'
);

select is(
  (select report_count from public.list_reported_garden_comments() limit 1),
  1,
  'the report appears in the admin queue'
);

select ok(
  public.moderate_garden_comment_reports(
    (select id from created_comment),
    '95000000-0000-4000-8000-000000000001',
    'dismiss'
  ),
  'an administrator can dismiss a report'
);

select ok(
  public.report_garden_comment(
    (select id from created_comment),
    '95000000-0000-4000-8000-000000000003'
  ),
  'a dismissed comment can be reported again later'
);

select is(
  (select report_count from public.list_reported_garden_comments() limit 1),
  1,
  'a repeated report returns to the admin queue'
);

select ok(
  public.moderate_garden_comment_reports(
    (select id from created_comment),
    '95000000-0000-4000-8000-000000000001',
    'remove'
  ),
  'an administrator can remove a reported comment'
);

select is(
  (
    select count(*)::integer from public.list_garden_comments(
      '95000000-0000-4000-8000-000000000010',
      '95000000-0000-4000-8000-000000000003', false
    )
  ),
  0,
  'a removed comment is no longer visible'
);

select * from finish();
rollback;
