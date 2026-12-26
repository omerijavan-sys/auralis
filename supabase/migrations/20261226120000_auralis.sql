-- =====================================================================
-- Auralis on Primegram's Supabase
-- Adds only auralis_* tables and auralis_* functions. Reuses Primegram's
-- auth.users, public.profiles (user_id, username, display_name, avatar_url),
-- public.has_role(uuid, app_role) and public.connect_banned(uuid).
-- Changes no Primegram table. Safe to run twice.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Artists: a Primegram account that releases music on Auralis
-- ---------------------------------------------------------------------
create table if not exists public.auralis_artists (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stage_name text not null check (char_length(btrim(stage_name)) between 1 and 60),
  username text,                 -- Primegram username at sign-up: artist page + Prime Pay tips
  avatar_url text,
  cover_url text,
  bio text check (bio is null or char_length(bio) <= 1000),
  location text check (location is null or char_length(location) <= 80),
  verified boolean not null default false,
  follower_count integer not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists auralis_artists_username_key on public.auralis_artists (lower(username)) where username is not null;

-- ---------------------------------------------------------------------
-- 2. Tracks: Auralis Originals (audio + cover live in Cloudflare R2)
-- ---------------------------------------------------------------------
create table if not exists public.auralis_tracks (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.auralis_artists(user_id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  genre text check (genre is null or char_length(genre) <= 40),
  mood text check (mood is null or char_length(mood) <= 40),
  audio_url text not null check (audio_url ~ '^https://'),
  cover_url text check (cover_url is null or cover_url ~ '^https://'),
  duration_s integer not null check (duration_s between 30 and 3600),
  play_count bigint not null default 0,
  like_count integer not null default 0,
  status text not null default 'live' check (status in ('live', 'hidden', 'removed')),
  created_at timestamptz not null default now()
);
create index if not exists auralis_tracks_live_new on public.auralis_tracks (created_at desc) where status = 'live';
create index if not exists auralis_tracks_live_hot on public.auralis_tracks (play_count desc) where status = 'live';
create index if not exists auralis_tracks_artist on public.auralis_tracks (artist_id, created_at desc);

create table if not exists public.auralis_plays (
  id bigserial primary key,
  track_id uuid not null references public.auralis_tracks(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists auralis_plays_track_time on public.auralis_plays (track_id, created_at desc);
create index if not exists auralis_plays_user_track on public.auralis_plays (user_id, track_id, created_at desc) where user_id is not null;

create table if not exists public.auralis_track_likes (
  user_id uuid not null references auth.users(id) on delete cascade,
  track_id uuid not null references public.auralis_tracks(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, track_id)
);

-- ---------------------------------------------------------------------
-- 3. Library backup: one JSON row per listener (liked, playlists, history)
-- ---------------------------------------------------------------------
create table if not exists public.auralis_libraries (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (pg_column_size(data) < 2000000),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 4. Helpers
-- ---------------------------------------------------------------------
create or replace function public.auralis_is_admin(_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select _uid is not null and public.has_role(_uid, 'admin')
$$;

create or replace function public.auralis_can_act()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and not coalesce(public.connect_banned(auth.uid()), false)
$$;

-- Artists may change their own words and pictures, never their badge or counts.
-- Runs as the caller (security invoker): our own functions run as the owner and may update counts.
create or replace function public.auralis_artists_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('anon', 'authenticated') and not public.auralis_is_admin(auth.uid()) then
    new.user_id := old.user_id;
    new.verified := old.verified;
    new.follower_count := old.follower_count;
    new.username := old.username;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;
drop trigger if exists auralis_artists_guard on public.auralis_artists;
create trigger auralis_artists_guard before update on public.auralis_artists
  for each row execute function public.auralis_artists_guard();

-- Artists may retitle or take down their songs; only admins hide or restore.
-- Runs as the caller (security invoker): our own functions run as the owner and may update counts.
create or replace function public.auralis_tracks_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('anon', 'authenticated') and not public.auralis_is_admin(auth.uid()) then
    new.id := old.id;
    new.artist_id := old.artist_id;
    new.audio_url := old.audio_url;
    new.duration_s := old.duration_s;
    new.play_count := old.play_count;
    new.like_count := old.like_count;
    new.created_at := old.created_at;
    if new.status <> old.status and not (old.status = 'live' and new.status = 'removed') then
      new.status := old.status;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists auralis_tracks_guard on public.auralis_tracks;
create trigger auralis_tracks_guard before update on public.auralis_tracks
  for each row execute function public.auralis_tracks_guard();

-- ---------------------------------------------------------------------
-- 5. Actions (the app calls these; tables are read-only to clients)
-- ---------------------------------------------------------------------
create or replace function public.auralis_become_artist(_stage_name text, _bio text default null, _location text default null)
returns public.auralis_artists language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  p record;
  row public.auralis_artists;
begin
  if not public.auralis_can_act() then raise exception 'Sign in first' using errcode = '42501'; end if;
  select username, avatar_url into p from public.profiles where user_id = me;
  if p.username is null then raise exception 'Set a Primegram username first'; end if;
  insert into public.auralis_artists (user_id, stage_name, username, avatar_url, bio, location)
  values (me, btrim(_stage_name), p.username, p.avatar_url, nullif(btrim(_bio), ''), nullif(btrim(_location), ''))
  on conflict (user_id) do update
    set stage_name = excluded.stage_name, bio = excluded.bio, location = excluded.location, avatar_url = coalesce(public.auralis_artists.avatar_url, excluded.avatar_url)
  returning * into row;
  return row;
end $$;

create or replace function public.auralis_publish_track(
  _title text, _genre text, _mood text, _audio_url text, _cover_url text, _duration_s integer
) returns public.auralis_tracks language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  row public.auralis_tracks;
  recent integer;
begin
  if not public.auralis_can_act() then raise exception 'Sign in first' using errcode = '42501'; end if;
  if not exists (select 1 from public.auralis_artists where user_id = me) then raise exception 'Make your artist page first'; end if;
  -- Files must be this artist's own uploads (the upload API names them auralis/<user id>/...).
  if position(('/auralis/' || me::text || '/audio/') in _audio_url) = 0 then raise exception 'That song file is not yours'; end if;
  if _cover_url is not null and position(('/auralis/' || me::text || '/cover/') in _cover_url) = 0 then raise exception 'That cover is not yours'; end if;
  select count(*) into recent from public.auralis_tracks where artist_id = me and created_at > now() - interval '1 day';
  if recent >= 20 then raise exception 'You can release up to 20 songs a day'; end if;
  insert into public.auralis_tracks (artist_id, title, genre, mood, audio_url, cover_url, duration_s)
  values (me, btrim(_title), nullif(btrim(_genre), ''), nullif(btrim(_mood), ''), _audio_url, _cover_url, _duration_s)
  returning * into row;
  return row;
end $$;

-- Counts a play after 30 s of listening. One per listener per song per 10 minutes;
-- signed-out plays are capped per song per minute so counts can't be pumped.
create or replace function public.auralis_log_play(_track uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if not exists (select 1 from public.auralis_tracks where id = _track and status = 'live') then return false; end if;
  if me is not null then
    if exists (select 1 from public.auralis_plays where user_id = me and track_id = _track and created_at > now() - interval '10 minutes') then
      return false;
    end if;
  elsif (select count(*) from public.auralis_plays where track_id = _track and user_id is null and created_at > now() - interval '1 minute') >= 20 then
    return false;
  end if;
  insert into public.auralis_plays (track_id, user_id) values (_track, me);
  update public.auralis_tracks set play_count = play_count + 1 where id = _track;
  return true;
end $$;

create or replace function public.auralis_like(_track uuid, _on boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  n integer;
begin
  if not public.auralis_can_act() then return false; end if;
  if _on then
    insert into public.auralis_track_likes (user_id, track_id)
    select me, _track where exists (select 1 from public.auralis_tracks where id = _track and status = 'live')
    on conflict do nothing;
    get diagnostics n = row_count;
    if n > 0 then update public.auralis_tracks set like_count = like_count + 1 where id = _track; end if;
  else
    delete from public.auralis_track_likes where user_id = me and track_id = _track;
    get diagnostics n = row_count;
    if n > 0 then update public.auralis_tracks set like_count = greatest(0, like_count - 1) where id = _track; end if;
  end if;
  return n > 0;
end $$;

-- ---------------------------------------------------------------------
-- 6. Row level security
-- ---------------------------------------------------------------------
alter table public.auralis_artists enable row level security;
alter table public.auralis_tracks enable row level security;
alter table public.auralis_plays enable row level security;
alter table public.auralis_track_likes enable row level security;
alter table public.auralis_libraries enable row level security;

drop policy if exists "auralis artists are public" on public.auralis_artists;
create policy "auralis artists are public" on public.auralis_artists for select using (true);
drop policy if exists "artists edit own page" on public.auralis_artists;
create policy "artists edit own page" on public.auralis_artists for update to authenticated
  using (user_id = auth.uid() or public.auralis_is_admin(auth.uid()))
  with check (user_id = auth.uid() or public.auralis_is_admin(auth.uid()));

drop policy if exists "live tracks are public" on public.auralis_tracks;
create policy "live tracks are public" on public.auralis_tracks for select
  using (status = 'live' or artist_id = auth.uid() or public.auralis_is_admin(auth.uid()));
drop policy if exists "artists manage own tracks" on public.auralis_tracks;
create policy "artists manage own tracks" on public.auralis_tracks for update to authenticated
  using (artist_id = auth.uid() or public.auralis_is_admin(auth.uid()))
  with check (artist_id = auth.uid() or public.auralis_is_admin(auth.uid()));

drop policy if exists "own likes" on public.auralis_track_likes;
create policy "own likes" on public.auralis_track_likes for select to authenticated using (user_id = auth.uid());

drop policy if exists "own library" on public.auralis_libraries;
create policy "own library" on public.auralis_libraries for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- auralis_plays: no client access at all (functions only).

revoke all on public.auralis_plays from anon, authenticated;
revoke insert, delete on public.auralis_artists, public.auralis_tracks from anon, authenticated;
revoke insert, update, delete on public.auralis_track_likes from anon, authenticated;
grant select on public.auralis_artists, public.auralis_tracks to anon, authenticated;
grant update (stage_name, avatar_url, cover_url, bio, location) on public.auralis_artists to authenticated;
grant update (title, genre, mood, cover_url, status) on public.auralis_tracks to authenticated;
grant select on public.auralis_track_likes to authenticated;
grant select, insert, update, delete on public.auralis_libraries to authenticated;

revoke execute on function public.auralis_become_artist(text, text, text) from public, anon;
revoke execute on function public.auralis_publish_track(text, text, text, text, text, integer) from public, anon;
revoke execute on function public.auralis_like(uuid, boolean) from public, anon;
revoke execute on function public.auralis_artists_guard() from public, anon, authenticated;
revoke execute on function public.auralis_tracks_guard() from public, anon, authenticated;
grant execute on function public.auralis_become_artist(text, text, text) to authenticated;
grant execute on function public.auralis_publish_track(text, text, text, text, text, integer) to authenticated;
grant execute on function public.auralis_like(uuid, boolean) to authenticated;
grant execute on function public.auralis_log_play(uuid) to anon, authenticated;
