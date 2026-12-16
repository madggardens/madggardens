begin;
select plan(2);

insert into storage.buckets (id, name, public)
values ('garden-upload-conflict-test', 'garden-upload-conflict-test', false)
on conflict (id) do nothing;

select lives_ok(
  $$
    insert into storage.objects (name, bucket_id, metadata, user_metadata, version)
    values (
      'owner/photo.webp',
      'garden-upload-conflict-test',
      '{}'::jsonb,
      '{}'::jsonb,
      'first-version'
    )
    on conflict (bucket_id, name collate "C") where archived_at is null
    do update set version = excluded.version
  $$,
  'Storage can infer the partial unique index used by uploads'
);

select is(
  (
    select count(*)
    from storage.objects
    where bucket_id = 'garden-upload-conflict-test'
      and name = 'owner/photo.webp'
      and archived_at is null
  ),
  1::bigint,
  'The upload conflict target identifies one current object'
);

select * from finish();
rollback;
