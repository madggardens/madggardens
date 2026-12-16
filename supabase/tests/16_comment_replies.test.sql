begin;
select plan(10);

insert into auth.users (id, email)
values
  ('96000000-0000-4000-8000-000000000001', 'reply-owner@example.test'),
  ('96000000-0000-4000-8000-000000000002', 'reply-author@example.test'),
  ('96000000-0000-4000-8000-000000000003', 'reply-neighbour@example.test');

insert into public.guerrilla_gardens (
  id, name, geom, status, moderation, created_by, moderated_by, moderated_at
) values (
  '96000000-0000-4000-8000-000000000010',
  'Jardín con conversación',
  extensions.st_setsrid(extensions.st_makepoint(-3.70, 40.41), 4326)::extensions.geography,
  'plantado',
  'aprobado',
  '96000000-0000-4000-8000-000000000001',
  '96000000-0000-4000-8000-000000000001',
  statement_timestamp()
);

select is(
  public.set_user_nickname('96000000-0000-4000-8000-000000000002', 'Raíz Verde'),
  'Raíz Verde',
  'the root author has a nickname'
);

select is(
  public.set_user_nickname('96000000-0000-4000-8000-000000000003', 'Rama Verde'),
  'Rama Verde',
  'the reply author has a nickname'
);

create temporary table root_comment as
select public.create_garden_comment(
  '96000000-0000-4000-8000-000000000010',
  '96000000-0000-4000-8000-000000000002',
  '¿Alguien puede regar mañana?',
  null
) as id;

select ok((select id is not null from root_comment), 'a root comment can be created');

create temporary table reply_comment as
select public.create_garden_comment(
  '96000000-0000-4000-8000-000000000010',
  '96000000-0000-4000-8000-000000000003',
  'Sí, me paso por la tarde.',
  (select id from root_comment)
) as id;

select ok((select id is not null from reply_comment), 'a reply can be created');

select is(
  (
    select parent_comment_id
    from public.list_garden_comments(
      '96000000-0000-4000-8000-000000000010',
      '96000000-0000-4000-8000-000000000003',
      false
    )
    where id = (select id from reply_comment)
  ),
  (select id from root_comment),
  'the reply points to its root comment'
);

select is(
  (
    select count(*)::integer
    from public.list_garden_comments(
      '96000000-0000-4000-8000-000000000010',
      '96000000-0000-4000-8000-000000000003',
      false
    )
  ),
  2,
  'the conversation returns the root and its reply'
);

select throws_ok(
  format(
    $$select public.create_garden_comment(
      '96000000-0000-4000-8000-000000000010',
      '96000000-0000-4000-8000-000000000002',
      'Respuesta de segundo nivel',
      %L
    )$$,
    (select id from reply_comment)
  ),
  'P0001',
  'NESTED_REPLY_NOT_ALLOWED',
  'a reply cannot receive another reply'
);

select ok(
  public.report_garden_comment(
    (select id from root_comment),
    '96000000-0000-4000-8000-000000000003'
  ),
  'the root comment can be reported'
);

select ok(
  public.moderate_garden_comment_reports(
    (select id from root_comment),
    '96000000-0000-4000-8000-000000000001',
    'remove'
  ),
  'the reported root can be removed'
);

select is(
  (
    select count(*)::integer
    from public.list_garden_comments(
      '96000000-0000-4000-8000-000000000010',
      '96000000-0000-4000-8000-000000000003',
      false
    )
  ),
  0,
  'replies are hidden when their root comment is removed'
);

select * from finish();
rollback;
