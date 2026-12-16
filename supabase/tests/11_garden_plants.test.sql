begin;

select plan(10);

insert into auth.users (id, email)
values
  ('94000000-0000-4000-8000-000000000001', 'plants-admin@example.test'),
  ('94000000-0000-4000-8000-000000000002', 'plants-owner@example.test'),
  ('94000000-0000-4000-8000-000000000003', 'plants-neighbour@example.test');

insert into public.guerrilla_gardens (
  id, name, geom, status, moderation, created_by, moderated_by, moderated_at
)
values (
  '94000000-0000-4000-8000-000000000010',
  'Jardín botánico de prueba',
  extensions.st_setsrid(extensions.st_makepoint(-3.67, 40.44), 4326)::extensions.geography,
  'plantado',
  'aprobado',
  '94000000-0000-4000-8000-000000000002',
  '94000000-0000-4000-8000-000000000001',
  statement_timestamp()
);

select ok(
  public.replace_garden_plants(
    '94000000-0000-4000-8000-000000000010',
    '[
      {"taxon_id":133395,"scientific_name":"Lavandula angustifolia","common_name":"Lavanda","rank":"species","family":"Lamiaceae","photo_url":"https://inaturalist-open-data.s3.amazonaws.com/photos/157057/square.jpg","photo_attribution":"(c) David Midgley, some rights reserved (CC BY-NC)","photo_license_code":"cc-by-nc"},
      {"taxon_id":55960,"scientific_name":"Mentha spicata","common_name":"Hierbabuena","rank":"species","family":"Lamiaceae"}
    ]'::jsonb
  ),
  'the creator can persist the initial plant list'
);

select is(
  (select count(*)::integer from public.get_garden_plants('94000000-0000-4000-8000-000000000010')),
  2,
  'the garden exposes its initial plants'
);

select is(
  (
    select photo_license_code
    from public.get_garden_plants('94000000-0000-4000-8000-000000000010')
    where taxon_id = 133395
  ),
  'cc-by-nc',
  'the garden keeps the iNaturalist photo license snapshot'
);

select ok(
  (
    select photo_url
    from public.get_garden_plants('94000000-0000-4000-8000-000000000010')
    where taxon_id = 133395
  ) like 'https://%',
  'the garden exposes an HTTPS plant thumbnail'
);

create temporary table plant_suggestion as
select public.create_garden_plant_suggestion(
  '94000000-0000-4000-8000-000000000010',
  '94000000-0000-4000-8000-000000000003',
  '[
    {"taxon_id":133395,"scientific_name":"Lavandula angustifolia","common_name":"Lavanda verdadera","rank":"species","family":"Lamiaceae"},
    {"taxon_id":63124,"scientific_name":"Salvia rosmarinus","common_name":"Romero","rank":"species","family":"Lamiaceae"}
  ]'::jsonb
) as id;

select is(
  (select count(*)::integer from public.get_suggestion_plants((select id from plant_suggestion))),
  2,
  'a plant-only suggestion stores its proposed taxa'
);

select is(
  (select count(*)::integer from public.get_garden_plants('94000000-0000-4000-8000-000000000010')),
  2,
  'pending plant suggestions do not change the public garden'
);

select is(
  jsonb_array_length(public.begin_suggestion_approval(
    (select id from plant_suggestion),
    '94000000-0000-4000-8000-000000000002',
    false
  )->'photos'),
  0,
  'a plant-only suggestion enters approval without photos'
);

select ok(
  public.complete_suggestion_approval(
    (select id from plant_suggestion),
    '94000000-0000-4000-8000-000000000002',
    '94000000-0000-4000-8000-000000000020',
    '{}'::uuid[],
    '{}'::text[],
    '{}'::text[]
  ),
  'the owner can approve a plant-only suggestion'
);

select is(
  (select count(*)::integer from public.get_garden_plants('94000000-0000-4000-8000-000000000010')),
  3,
  'approval adds new taxa without duplicating existing ones'
);

select is(
  (
    select common_name
    from public.get_garden_plants('94000000-0000-4000-8000-000000000010')
    where taxon_id = 133395
  ),
  'Lavanda verdadera',
  'approval refreshes the stored taxonomic label for an existing taxon'
);

select * from finish();

rollback;
