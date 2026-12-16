begin;

select plan(8);

insert into auth.users (id, email)
values
  ('94000000-0000-4000-8000-000000000001', 'comprehensive-owner@example.test'),
  ('94000000-0000-4000-8000-000000000002', 'comprehensive-neighbour@example.test');

insert into public.guerrilla_gardens (
  id, name, description, geom, status, moderation, created_by, moderated_by, moderated_at
) values (
  '94000000-0000-4000-8000-000000000010',
  'Nombre original',
  'Descripción original',
  extensions.st_setsrid(extensions.st_makepoint(-3.70, 40.41), 4326)::extensions.geography,
  'en_proceso',
  'aprobado',
  '94000000-0000-4000-8000-000000000001',
  '94000000-0000-4000-8000-000000000001',
  statement_timestamp()
);

insert into public.garden_needs (garden_id, need)
values ('94000000-0000-4000-8000-000000000010', 'summer_watering');

insert into public.garden_plants (
  garden_id, taxon_id, scientific_name, common_name, rank, family
) values (
  '94000000-0000-4000-8000-000000000010', 1, 'Planta original', null,
  'species', null
);

create temporary table comprehensive_suggestion as
select public.create_garden_suggestion_v2(
  '94000000-0000-4000-8000-000000000010',
  '94000000-0000-4000-8000-000000000002',
  'Nombre vecinal', true,
  null, false,
  null, null, false,
  'exuberante', true,
  array['waste_cleanup', 'new_plants'], true,
  true,
  '{}'::uuid[]
) as id;

select is(
  public.get_garden_suggestion(
    (select id from comprehensive_suggestion),
    '94000000-0000-4000-8000-000000000002', false
  )->>'proposedName',
  'Nombre vecinal',
  'the full suggestion exposes the proposed name'
);

select is(
  public.get_garden_suggestion(
    (select id from comprehensive_suggestion),
    '94000000-0000-4000-8000-000000000002', false
  )->>'plantsPresent',
  'true',
  'an empty proposed plant list remains an intentional replacement'
);

select is(
  jsonb_array_length(public.begin_suggestion_approval(
    (select id from comprehensive_suggestion),
    '94000000-0000-4000-8000-000000000001', false
  )->'photos'),
  0,
  'a field-only suggestion can enter approval'
);

select ok(
  public.complete_suggestion_approval(
    (select id from comprehensive_suggestion),
    '94000000-0000-4000-8000-000000000001',
    '94000000-0000-4000-8000-000000000020',
    '{}'::uuid[], '{}'::text[], '{}'::text[]
  ),
  'the comprehensive suggestion can be approved'
);

select is(
  (select name from public.guerrilla_gardens where id = '94000000-0000-4000-8000-000000000010'),
  'Nombre vecinal',
  'approval applies the proposed name'
);

select is(
  (select status::text from public.guerrilla_gardens where id = '94000000-0000-4000-8000-000000000010'),
  'exuberante',
  'approval applies the proposed status'
);

select is(
  (select string_agg(need, ',' order by need) from public.garden_needs where garden_id = '94000000-0000-4000-8000-000000000010'),
  'new_plants,waste_cleanup',
  'approval replaces garden needs'
);

select is(
  (select count(*)::integer from public.garden_plants where garden_id = '94000000-0000-4000-8000-000000000010'),
  0,
  'approval can intentionally clear the plant list'
);

select * from finish();
rollback;
