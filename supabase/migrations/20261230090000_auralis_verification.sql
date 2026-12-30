-- =====================================================================
-- Auralis: artist verification, song review and moderation.
-- Changes only auralis_* objects. Reuses Aurora Admin's _admin_hub_need
-- (role + entry code) and _admin_hub_write (activity log). Safe to run twice.
-- =====================================================================

-- What a person sends in to be verified. Private: the person and admins only.
create table if not exists public.auralis_verifications (
  user_id uuid primary key references auth.users(id) on delete cascade,
  legal_name text not null check (char_length(btrim(legal_name)) between 3 and 80),
  phone text check (phone is null or char_length(phone) <= 30),
  links text not null check (char_length(btrim(links)) between 8 and 600),
  about text not null check (char_length(btrim(about)) between 20 and 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text check (review_note is null or char_length(review_note) <= 300),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid
);

create table if not exists public.auralis_suspensions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 3 and 300),
  created_at timestamptz not null default now(),
  created_by uuid
);

alter table public.auralis_tracks add column if not exists review_note text;
alter table public.auralis_tracks add column if not exists hidden_by_suspension boolean not null default false;
alter table public.auralis_tracks drop constraint if exists auralis_tracks_status_check;
alter table public.auralis_tracks add constraint auralis_tracks_status_check
  check (status in ('pending', 'live', 'rejected', 'hidden', 'removed'));

alter table public.auralis_verifications enable row level security;
alter table public.auralis_suspensions enable row level security;
revoke all on public.auralis_verifications, public.auralis_suspensions from anon, authenticated;
grant select on public.auralis_verifications, public.auralis_suspensions to authenticated;
drop policy if exists "own verification" on public.auralis_verifications;
create policy "own verification" on public.auralis_verifications for select to authenticated using (user_id = auth.uid());
drop policy if exists "own suspension" on public.auralis_suspensions;
create policy "own suspension" on public.auralis_suspensions for select to authenticated using (user_id = auth.uid());

create or replace function public.auralis_suspended(_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.auralis_suspensions where user_id = _uid)
$$;

-- Nobody is shown as an artist just for signing up: they must be verified or have an approved song.
drop policy if exists "auralis artists are public" on public.auralis_artists;
create policy "auralis artists are public" on public.auralis_artists for select using (
  user_id = auth.uid()
  or public.auralis_is_admin(auth.uid())
  or (not public.auralis_suspended(user_id)
      and (verified or exists (select 1 from public.auralis_tracks t where t.artist_id = auralis_artists.user_id and t.status = 'live')))
);

-- Artists may retitle or take down songs. An unverified artist who changes what
-- was approved (title or cover) goes back to review.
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
    new.review_note := old.review_note;
    new.hidden_by_suspension := old.hidden_by_suspension;
    -- artists can only take a song down; a hidden song stays in the admins' hands
    if new.status <> old.status and not (old.status in ('live', 'pending', 'rejected') and new.status = 'removed') then
      new.status := old.status;
    end if;
    if new.status = 'live' and (new.title is distinct from old.title or new.cover_url is distinct from old.cover_url)
       and not exists (select 1 from public.auralis_artists a where a.user_id = old.artist_id and a.verified) then
      new.status := 'pending';
    end if;
    if new.cover_url is distinct from old.cover_url and new.cover_url is not null
       and position(('/auralis/' || old.artist_id::text || '/cover/') in new.cover_url) = 0 then
      new.cover_url := old.cover_url;
    end if;
  end if;
  return new;
end $$;

create or replace function public.auralis_become_artist(_stage_name text, _bio text default null, _location text default null)
returns public.auralis_artists language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  p record;
  row public.auralis_artists;
begin
  if not public.auralis_can_act() then raise exception 'Sign in first' using errcode = '42501'; end if;
  if public.auralis_suspended(me) then raise exception 'Your artist account is suspended'; end if;
  -- a verified name can't be swapped for someone else's
  if exists (select 1 from public.auralis_artists where user_id = me and verified and stage_name <> btrim(_stage_name)) then
    raise exception 'Ask an admin to change a verified artist name';
  end if;
  select username, avatar_url into p from public.profiles where user_id = me;
  if p.username is null then raise exception 'Set a Primegram username first'; end if;
  insert into public.auralis_artists (user_id, stage_name, username, avatar_url, bio, location)
  values (me, btrim(_stage_name), p.username, p.avatar_url, nullif(btrim(_bio), ''), nullif(btrim(_location), ''))
  on conflict (user_id) do update
    set stage_name = excluded.stage_name, bio = excluded.bio, location = excluded.location, avatar_url = coalesce(public.auralis_artists.avatar_url, excluded.avatar_url)
  returning * into row;
  return row;
end $$;

-- The verified name is fixed for direct table updates too.
create or replace function public.auralis_artists_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('anon', 'authenticated') and not public.auralis_is_admin(auth.uid()) then
    new.user_id := old.user_id;
    new.verified := old.verified;
    new.follower_count := old.follower_count;
    new.username := old.username;
    new.created_at := old.created_at;
    if old.verified then new.stage_name := old.stage_name; end if;
  end if;
  return new;
end $$;

create or replace function public.auralis_request_verification(_legal_name text, _phone text, _links text, _about text)
returns public.auralis_verifications language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  row public.auralis_verifications;
begin
  if not public.auralis_can_act() then raise exception 'Sign in first' using errcode = '42501'; end if;
  if public.auralis_suspended(me) then raise exception 'Your artist account is suspended'; end if;
  if not exists (select 1 from public.auralis_artists where user_id = me) then raise exception 'Make your artist page first'; end if;
  if exists (select 1 from public.auralis_artists where user_id = me and verified) then raise exception 'You are already verified'; end if;
  if exists (select 1 from public.auralis_verifications where user_id = me and status = 'pending') then
    raise exception 'Your request is already waiting for review';
  end if;
  if exists (select 1 from public.auralis_verifications where user_id = me and status = 'rejected' and reviewed_at > now() - interval '7 days') then
    raise exception 'You can apply again 7 days after a decision';
  end if;
  insert into public.auralis_verifications (user_id, legal_name, phone, links, about)
  values (me, btrim(_legal_name), nullif(btrim(_phone), ''), btrim(_links), btrim(_about))
  on conflict (user_id) do update
    set legal_name = excluded.legal_name, phone = excluded.phone, links = excluded.links, about = excluded.about,
        status = 'pending', review_note = null, submitted_at = now(), reviewed_at = null, reviewed_by = null
  returning * into row;
  return row;
end $$;

-- Verified artists release at once; everyone else waits for an admin.
create or replace function public.auralis_publish_track(
  _title text, _genre text, _mood text, _audio_url text, _cover_url text, _duration_s integer
) returns public.auralis_tracks language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  row public.auralis_tracks;
  is_verified boolean;
begin
  if not public.auralis_can_act() then raise exception 'Sign in first' using errcode = '42501'; end if;
  if public.auralis_suspended(me) then raise exception 'Your artist account is suspended'; end if;
  select verified into is_verified from public.auralis_artists where user_id = me;
  if is_verified is null then raise exception 'Make your artist page first'; end if;
  if position(('/auralis/' || me::text || '/audio/') in _audio_url) = 0 then raise exception 'That song file is not yours'; end if;
  if _cover_url is not null and position(('/auralis/' || me::text || '/cover/') in _cover_url) = 0 then raise exception 'That cover is not yours'; end if;
  if (select count(*) from public.auralis_tracks where artist_id = me and created_at > now() - interval '1 day') >= 20 then
    raise exception 'You can release up to 20 songs a day';
  end if;
  if not is_verified and (select count(*) from public.auralis_tracks where artist_id = me and status = 'pending') >= 5 then
    raise exception 'You have 5 songs waiting for review. Upload more once they are checked, or get verified.';
  end if;
  insert into public.auralis_tracks (artist_id, title, genre, mood, audio_url, cover_url, duration_s, status)
  values (me, btrim(_title), nullif(btrim(_genre), ''), nullif(btrim(_mood), ''), _audio_url, _cover_url, _duration_s,
          case when is_verified then 'live' else 'pending' end)
  returning * into row;
  return row;
end $$;

-- ---------------------------------------------------------------------
-- Admin actions (full admins, through Aurora Admin)
-- ---------------------------------------------------------------------
create or replace function public.admin_hub_auralis_counts()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._admin_hub_need(true);
  return jsonb_build_object(
    'requests', (select count(*) from public.auralis_verifications where status = 'pending'),
    'songs', (select count(*) from public.auralis_tracks where status = 'pending'),
    'artists', (select count(*) from public.auralis_artists),
    'verified', (select count(*) from public.auralis_artists where verified),
    'suspended', (select count(*) from public.auralis_suspensions));
end $$;

create or replace function public.admin_hub_auralis_artists(_filter text default 'requests', _q text default '')
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._admin_hub_need(true);
  return coalesce((select jsonb_agg(x) from (
    select a.user_id, a.stage_name, a.username, a.avatar_url, a.location, a.bio, a.verified,
           v.legal_name, v.phone, v.links, v.about, v.status as request_status, v.review_note, v.submitted_at,
           s.reason as suspended_reason,
           (select count(*) from public.auralis_tracks t where t.artist_id = a.user_id and t.status <> 'removed') as songs
    from public.auralis_artists a
    left join public.auralis_verifications v on v.user_id = a.user_id
    left join public.auralis_suspensions s on s.user_id = a.user_id
    where (case _filter
             when 'requests' then v.status = 'pending'
             when 'verified' then a.verified
             when 'suspended' then s.user_id is not null
             else true end)
      and (coalesce(btrim(_q), '') = '' or a.stage_name ilike '%' || btrim(_q) || '%' or a.username ilike '%' || btrim(_q) || '%')
    order by v.submitted_at asc nulls last, a.created_at desc
    limit 100) x), '[]'::jsonb);
end $$;

create or replace function public.admin_hub_auralis_songs(_status text default 'pending', _q text default '')
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._admin_hub_need(true);
  return coalesce((select jsonb_agg(x) from (
    select t.id, t.title, t.genre, t.audio_url, t.cover_url, t.duration_s, t.play_count, t.status, t.review_note, t.created_at,
           a.stage_name, a.username, a.verified
    from public.auralis_tracks t join public.auralis_artists a on a.user_id = t.artist_id
    where t.status = _status
      and (coalesce(btrim(_q), '') = '' or t.title ilike '%' || btrim(_q) || '%' or a.stage_name ilike '%' || btrim(_q) || '%')
    order by (case when _status = 'pending' then t.created_at end) asc, t.created_at desc
    limit 100) x), '[]'::jsonb);
end $$;

-- approve / reject a request, or grant / take away the blue tick directly
create or replace function public.admin_hub_auralis_verify(_user uuid, _verified boolean, _note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._admin_hub_need(true);
  if not exists (select 1 from public.auralis_artists where user_id = _user) then raise exception 'No such artist'; end if;
  if _verified and public.auralis_suspended(_user) then raise exception 'Lift the suspension first'; end if;
  if not _verified and char_length(btrim(coalesce(_note, ''))) < 3 then raise exception 'Give a reason'; end if;
  update public.auralis_artists set verified = _verified where user_id = _user;
  update public.auralis_verifications
     set status = case when _verified then 'approved' else 'rejected' end,
         review_note = nullif(btrim(coalesce(_note, '')), ''), reviewed_at = now(), reviewed_by = auth.uid()
   where user_id = _user;
  perform public._admin_hub_write('auralis', case when _verified then 'verify_artist' else 'refuse_or_remove_tick' end,
                                  _user, _user::text, jsonb_build_object('note', _note));
end $$;

-- _status: 'live' (approve / restore), 'rejected', 'hidden', 'removed'
create or replace function public.admin_hub_auralis_song(_track uuid, _status text, _note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare _artist uuid; _old text;
begin
  perform public._admin_hub_need(true);
  if _status not in ('live', 'rejected', 'hidden', 'removed') then raise exception 'Unknown status'; end if;
  if _status <> 'live' and char_length(btrim(coalesce(_note, ''))) < 3 then raise exception 'Give a reason'; end if;
  select artist_id, status into _artist, _old from public.auralis_tracks where id = _track for update;
  if _artist is null then raise exception 'No such song'; end if;
  if _old = 'removed' then raise exception 'That song was taken down'; end if;
  if _status = 'live' and public.auralis_suspended(_artist) then raise exception 'Lift the suspension first'; end if;
  update public.auralis_tracks
     set status = _status, review_note = nullif(btrim(coalesce(_note, '')), ''), hidden_by_suspension = false
   where id = _track;
  perform public._admin_hub_write('auralis', 'song_' || _status, _artist, _track::text, jsonb_build_object('note', _note));
end $$;

-- Ban from Auralis only (a Primegram-wide ban is admin_hub_ban).
create or replace function public.admin_hub_auralis_suspend(_user uuid, _on boolean, _reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._admin_hub_need(true);
  if _on then
    if public.has_role(_user, 'admin') then raise exception 'Admins can''t be suspended here'; end if;
    if char_length(btrim(coalesce(_reason, ''))) < 3 then raise exception 'Give a reason'; end if;
    insert into public.auralis_suspensions (user_id, reason, created_by) values (_user, btrim(_reason), auth.uid())
      on conflict (user_id) do update set reason = excluded.reason, created_by = excluded.created_by, created_at = now();
    update public.auralis_artists set verified = false where user_id = _user;
    update public.auralis_tracks set status = 'hidden', hidden_by_suspension = true
     where artist_id = _user and status in ('live', 'pending');
  else
    delete from public.auralis_suspensions where user_id = _user;
    -- songs that were hidden by the ban go back to review, not straight to live
    update public.auralis_tracks set status = 'pending', hidden_by_suspension = false
     where artist_id = _user and hidden_by_suspension;
  end if;
  perform public._admin_hub_write('auralis', case when _on then 'suspend_artist' else 'lift_suspension' end,
                                  _user, _user::text, jsonb_build_object('reason', _reason));
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'auralis_become_artist(text, text, text)', 'auralis_publish_track(text, text, text, text, text, integer)',
    'auralis_request_verification(text, text, text, text)', 'admin_hub_auralis_counts()',
    'admin_hub_auralis_artists(text, text)', 'admin_hub_auralis_songs(text, text)',
    'admin_hub_auralis_verify(uuid, boolean, text)', 'admin_hub_auralis_song(uuid, text, text)',
    'admin_hub_auralis_suspend(uuid, boolean, text)']
  loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
grant execute on function public.auralis_suspended(uuid) to anon, authenticated;

-- Listeners never see who was rejected or why: only live songs are public.
