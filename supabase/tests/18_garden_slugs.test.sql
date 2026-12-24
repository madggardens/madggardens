begin;

select plan(8);

select matches(
  (select slug from public.guerrilla_gardens where id = '40000000-0000-4000-8000-000000000001'),
  '^[a-z]+-[a-z]+-[a-z]+$',
  'existing gardens have a three-word URL'
);

select is(
  (select updated_at from public.guerrilla_gardens where id = '40000000-0000-4000-8000-000000000001'),
  '2026-09-18T10:00:00Z'::timestamptz,
  'backfilling the URL preserves the last edit date'
);

select is(
  public.get_visible_garden_by_reference(
    p_slug => (select slug from public.guerrilla_gardens where id = '40000000-0000-4000-8000-000000000001')
  ),
  public.get_visible_garden_by_reference(p_id => '40000000-0000-4000-8000-000000000001'),
  'both references return the same visible garden'
);

select is(
  public.get_visible_garden_by_reference(
    p_slug => (select slug from public.guerrilla_gardens where id = '40000000-0000-4000-8000-000000000003')
  ),
  null::jsonb,
  'knowing a slug does not make a pending garden visible'
);

create temporary table test_slug_snapshots (fixture text primary key, slug text not null);

select setseed(0.18);
with created as (
  insert into public.guerrilla_gardens (id, name, geom, status)
  select '95000000-0000-4000-8000-000000000018', 'Slug test', geom, 'plantado'
  from public.guerrilla_gardens where id = '40000000-0000-4000-8000-000000000001'
  returning slug
)
insert into test_slug_snapshots select 'first', slug from created;

update public.guerrilla_gardens set name = 'Edited slug test'
where id = '95000000-0000-4000-8000-000000000018';

select is(
  (select slug from public.guerrilla_gardens where id = '95000000-0000-4000-8000-000000000018'),
  (select slug from test_slug_snapshots where fixture = 'first'),
  'a newly inserted garden receives a slug and retains it after edits'
);

delete from public.guerrilla_gardens where id = '95000000-0000-4000-8000-000000000018';

-- Restart the PRNG in the same position to force the same first candidate.
select setseed(0.18);
with created as (
  insert into public.guerrilla_gardens (id, name, geom, status)
  select '95000000-0000-4000-8000-000000000019', 'Slug collision test', geom, 'plantado'
  from public.guerrilla_gardens where id = '40000000-0000-4000-8000-000000000001'
  returning slug
)
insert into test_slug_snapshots select 'second', slug from created;

select isnt(
  (select slug from test_slug_snapshots where fixture = 'second'),
  (select slug from test_slug_snapshots where fixture = 'first'),
  'a reserved slug is skipped on collision even after deletion'
);

select throws_ok(
  $$ update public.guerrilla_gardens set slug = 'albatros-colorado-fugaz'
     where id = '95000000-0000-4000-8000-000000000019' $$,
  'P0001', 'Garden slugs cannot change',
  'a slug cannot be replaced'
);

select ok(
  not has_function_privilege(
    'authenticated', 'public.get_visible_garden_by_reference(uuid,text,uuid,boolean)', 'execute'
  ),
  'only the API service can supply viewer permissions to the lookup'
);

select * from finish();
rollback;
