-- All-in-one: lesson videos live in this Supabase project (no VdoCipher).
-- Private bucket: nobody can open a video file by its address. A buyer of the bundle (or the team) gets a
-- link that expires in a few hours; the player puts the buyer's name and phone over the video.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', false, 5368709120, array['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- why the last move from systeme.io failed (shown to the team)
alter table public.lesson_media add column if not exists move_error text;

alter table public.lesson_media drop constraint if exists lesson_media_kind_check;
alter table public.lesson_media add constraint lesson_media_kind_check check (kind in ('mp4', 'youtube', 'storage'));

drop policy if exists "videos: team manages" on storage.objects;
create policy "videos: team manages" on storage.objects for all to authenticated
  using (bucket_id = 'videos' and public.is_team()) with check (bucket_id = 'videos' and public.is_team());

drop policy if exists "videos: buyers watch" on storage.objects;
create policy "videos: buyers watch" on storage.objects for select to authenticated using (
  bucket_id = 'videos' and exists (
    select 1 from public.lesson_media m
    join public.lessons l on l.id = m.lesson_id
    join public.orders o on o.bundle = l.bundle
    where m.kind = 'storage' and m.ref = storage.objects.name
      and o.user_id = auth.uid() and o.status in ('paid', 'refund_requested')));

select id, public, file_size_limit from storage.buckets where id = 'videos';
