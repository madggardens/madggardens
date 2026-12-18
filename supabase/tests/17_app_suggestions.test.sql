begin;
select plan(6);

insert into auth.users (id, email)
values ('97000000-0000-4000-8000-000000000001', 'suggestions@example.test');

select is(
  public.set_user_nickname('97000000-0000-4000-8000-000000000001', 'Vecina con ideas'),
  'Vecina con ideas',
  'the author can have a public nickname'
);

create temporary table created_app_suggestion as
select public.create_app_suggestion(
  '97000000-0000-4000-8000-000000000001',
  'usability',
  'Mejorar los filtros',
  'Sería útil conservar los filtros al volver al mapa.'
) as id;

select ok((select id is not null from created_app_suggestion), 'a suggestion can be created');

select is(
  (select title from public.list_app_suggestions(100) limit 1),
  'Mejorar los filtros',
  'administrators can list the suggestion content through the service function'
);

select is(
  (select author_nickname from public.list_app_suggestions(100) limit 1),
  'Vecina con ideas',
  'the administrative list includes the author nickname'
);

select is(
  (select author_email from public.list_app_suggestions(100) limit 1),
  'suggestions@example.test',
  'the administrative list identifies the registered account'
);

select isnt(
  has_function_privilege(
    'authenticated',
    'public.list_app_suggestions(integer)',
    'EXECUTE'
  ),
  true,
  'authenticated clients cannot read the administrative suggestion queue directly'
);

select * from finish();
rollback;
