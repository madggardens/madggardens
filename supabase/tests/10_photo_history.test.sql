begin;

select plan(9);

insert into auth.users (id, email)
values
  ('92000000-0000-4000-8000-000000000001', 'history-admin@example.test'),
  ('92000000-0000-4000-8000-000000000002', 'history-owner@example.test'),
  ('92000000-0000-4000-8000-000000000003', 'history-neighbour@example.test');

insert into public.guerrilla_gardens (
  id, name, geom, status, moderation, created_by, moderated_by, moderated_at
)
values (
  '92000000-0000-4000-8000-000000000010',
  'Jardín con histórico',
  extensions.st_setsrid(extensions.st_makepoint(-3.68, 40.43), 4326)::extensions.geography,
  'plantado',
  'aprobado',
  '92000000-0000-4000-8000-000000000002',
  '92000000-0000-4000-8000-000000000001',
  statement_timestamp()
);

insert into public.garden_photos (
  id, garden_id, owner_id, original_path, public_path, thumbnail_path,
  mime_type, size_bytes, position, status, upload_expires_at, published_at, taken_on
)
select
  ('92000000-0000-4000-8000-' || lpad(value::text, 12, '0'))::uuid,
  '92000000-0000-4000-8000-000000000010',
  '92000000-0000-4000-8000-000000000002',
  'owner/history-' || value || '.jpg',
  'history/initial-' || value || '/image.webp',
  'history/initial-' || value || '/thumbnail.webp',
  'image/jpeg', 100, value - 20, 'publicada',
  statement_timestamp() + interval '1 hour', statement_timestamp(),
  date '2026-01-01' + (value - 20)
from generate_series(20, 24) as value;

insert into public.garden_photos (
  id, owner_id, original_path, mime_type, size_bytes, upload_expires_at, taken_on
)
select
  ('92000000-0000-4000-8000-' || lpad(value::text, 12, '0'))::uuid,
  '92000000-0000-4000-8000-000000000003',
  'neighbour/history-' || value || '.jpg',
  'image/jpeg', 100, statement_timestamp() + interval '1 hour',
  date '2026-06-01' + (value - 30)
from generate_series(30, 34) as value;

create temporary table history_suggestion as
select public.create_garden_suggestion(
  '92000000-0000-4000-8000-000000000010',
  '92000000-0000-4000-8000-000000000003',
  null,
  false,
  array(
    select ('92000000-0000-4000-8000-' || lpad(value::text, 12, '0'))::uuid
    from generate_series(30, 34) as value
  )
) as id;

select is(
  (select count(*)::integer from history_suggestion),
  1,
  'a suggestion can add five photos to a garden that already has five'
);

select is(
  jsonb_array_length(public.begin_suggestion_approval(
    (select id from history_suggestion),
    '92000000-0000-4000-8000-000000000001',
    true
  )->'photos'),
  5,
  'all five historical photos enter processing'
);

select ok(
  public.complete_suggestion_approval(
    (select id from history_suggestion),
    '92000000-0000-4000-8000-000000000001',
    '92000000-0000-4000-8000-000000000040',
    array(
      select ('92000000-0000-4000-8000-' || lpad(value::text, 12, '0'))::uuid
      from generate_series(30, 34) as value
    ),
    array(select 'history/new-' || value || '/image.webp' from generate_series(30, 34) as value),
    array(select 'history/new-' || value || '/thumbnail.webp' from generate_series(30, 34) as value)
  ),
  'the five-photo suggestion can be approved'
);

select is(
  (select count(*)::integer from public.garden_photos where garden_id = '92000000-0000-4000-8000-000000000010' and status = 'publicada'),
  10,
  'the garden retains all ten historical photos'
);

select is(
  (select max(position)::integer from public.garden_photos where garden_id = '92000000-0000-4000-8000-000000000010'),
  9,
  'new photos receive positions after the initial set'
);

select is(
  (public.get_visible_garden('92000000-0000-4000-8000-000000000010', null, false)->'photos'->0->>'takenOn'),
  '2026-06-05',
  'the public history starts with the newest photo date'
);

select is(
  (public.get_visible_garden('92000000-0000-4000-8000-000000000010', null, false)->'photos'->9->>'takenOn'),
  '2026-01-01',
  'the public history ends with the oldest photo date'
);

select is(
  (select taken_on::text from public.garden_photos where id = '92000000-0000-4000-8000-000000000030'),
  '2026-06-01',
  'each suggested photo preserves its individual capture date'
);

insert into public.garden_photos (
  id, garden_id, owner_id, original_path, public_path, thumbnail_path,
  mime_type, size_bytes, position, status, upload_expires_at, published_at, taken_on
)
select
  ('92000000-0000-4000-8001-' || lpad(value::text, 12, '0'))::uuid,
  '92000000-0000-4000-8000-000000000010',
  '92000000-0000-4000-8000-000000000002',
  'owner/limit-' || value || '.jpg',
  'history/limit-' || value || '/image.webp',
  'history/limit-' || value || '/thumbnail.webp',
  'image/jpeg', 100, value - 40, 'publicada',
  statement_timestamp() + interval '1 hour', statement_timestamp(), date '2026-07-01'
from generate_series(50, 89) as value;

insert into public.garden_photos (
  id, owner_id, original_path, mime_type, size_bytes, upload_expires_at, taken_on
) values (
  '92000000-0000-4000-8000-000000000090',
  '92000000-0000-4000-8000-000000000003',
  'neighbour/over-limit.jpg',
  'image/jpeg', 100, statement_timestamp() + interval '1 hour', date '2026-08-01'
);

select throws_ok(
  $$
    select public.create_garden_suggestion(
      '92000000-0000-4000-8000-000000000010',
      '92000000-0000-4000-8000-000000000003',
      null,
      false,
      array['92000000-0000-4000-8000-000000000090'::uuid]
    )
  $$,
  '22023',
  'GARDEN_PHOTO_LIMIT_EXCEEDED',
  'a garden cannot exceed fifty published photos'
);

select * from finish();

rollback;
