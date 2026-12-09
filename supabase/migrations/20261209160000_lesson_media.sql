-- Lessons moved from systeme.io: a section name, and where the video lives until it is moved to VdoCipher.
alter table public.lessons add column if not exists section text;

create table if not exists public.lesson_media (
  lesson_id uuid primary key references public.lessons on delete cascade,
  kind text not null check (kind in ('mp4', 'youtube')),
  ref text not null           -- mp4 address, or YouTube video id
);
alter table public.lesson_media enable row level security;
grant select, insert, update, delete on public.lesson_media to authenticated;

-- Only the team and people who bought the bundle can see where a video is.
create policy "team" on public.lesson_media for all using (public.is_team()) with check (public.is_team());
create policy "buyers" on public.lesson_media for select using (
  exists (select 1 from public.lessons l join public.orders o on o.bundle = l.bundle
          where l.id = lesson_media.lesson_id and o.user_id = auth.uid() and o.status in ('paid', 'refund_requested')));
