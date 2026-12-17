begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(12);

insert into auth.users(id) values
('11111111-1111-4111-8111-111111111111'),
('22222222-2222-4222-8222-222222222222');
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';

select is((archive_apply('{"id":"aa000000-0000-4000-8000-000000000001","account":"11111111-1111-4111-8111-111111111111","base":0,"entry":{"kind":"watch","key":"movie-1726","value":true}}')->>'accepted')::boolean,true,'owner creates a watch record');
select is((archive_apply('{"id":"aa000000-0000-4000-8000-000000000001","account":"11111111-1111-4111-8111-111111111111","base":0,"entry":{"kind":"watch","key":"movie-1726","value":true}}')->'entry'->>'version')::int,1,'replaying an acknowledgement does not increment version');
select is((archive_apply('{"id":"aa000000-0000-4000-8000-000000000002","account":"11111111-1111-4111-8111-111111111111","base":1,"entry":{"kind":"watch","key":"movie-1726","value":false}}')->>'accepted')::boolean,true,'owner cancels using current version');
select is((archive_apply('{"id":"aa000000-0000-4000-8000-000000000003","account":"11111111-1111-4111-8111-111111111111","base":1,"entry":{"kind":"watch","key":"movie-1726","value":true}}')->>'accepted')::boolean,false,'stale client cannot resurrect a tombstone');
select is((archive_snapshot('11111111-1111-4111-8111-111111111111')->0->>'value')::boolean,false,'second client for owner reads tombstone');
select is((select version from public.watch_records where movie_id='movie-1726'),2,'version remains monotonic');
select is((select watch_count from public.watch_records where movie_id='movie-1726'),1,'retry and cancellation do not duplicate count');

set local request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
select is((select count(*) from public.watch_records),0::bigint,'other user cannot read a private record');
select is((select jsonb_array_length(archive_snapshot('11111111-1111-4111-8111-111111111111'))),0,'snapshot discloses no other account data');
select is_empty('update public.watch_records set watched=true returning *','other user cannot update private record');
select is_empty('delete from public.watch_records returning *','other user cannot delete private record');
select throws_ok($test$insert into public.watch_records(user_id,movie_id,watched) values('11111111-1111-4111-8111-111111111111','movie-1724',true)$test$,'42501',null,'other user cannot insert for owner');

select * from finish();
rollback;
