begin;

select plan(6);

insert into auth.users (id, email)
values ('95000000-0000-4000-8000-000000000001', 'needs-owner@example.test');

insert into public.guerrilla_gardens (
  id, name, geom, status, moderation, created_by
)
values (
  '95000000-0000-4000-8000-000000000010',
  'Jardín con necesidades',
  extensions.st_setsrid(extensions.st_makepoint(-3.68, 40.43), 4326)::extensions.geography,
  'plantado',
  'pendiente',
  '95000000-0000-4000-8000-000000000001'
);

select ok(
  public.replace_garden_needs(
    '95000000-0000-4000-8000-000000000010',
    array['summer_watering', 'waste_cleanup', 'new_plants']
  ),
  'the creator can persist garden needs'
);

select is(
  (select count(*)::integer from public.get_garden_needs('95000000-0000-4000-8000-000000000010')),
  3,
  'the garden exposes all selected needs'
);

select is(
  (select need from public.get_garden_needs('95000000-0000-4000-8000-000000000010') limit 1),
  'summer_watering',
  'needs use a stable presentation order'
);

select throws_ok(
  $$select public.replace_garden_needs(
    '95000000-0000-4000-8000-000000000010',
    array['unsupported_need']
  )$$,
  '22023',
  'INVALID_GARDEN_NEEDS',
  'unsupported needs are rejected'
);

select ok(
  public.replace_garden_needs(
    '95000000-0000-4000-8000-000000000010',
    '{}'::text[]
  ),
  'the needs list can be cleared'
);

select is(
  (select count(*)::integer from public.get_garden_needs('95000000-0000-4000-8000-000000000010')),
  0,
  'clearing removes all previous needs'
);

select * from finish();

rollback;
