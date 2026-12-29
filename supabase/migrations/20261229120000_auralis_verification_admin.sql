-- =====================================================================
-- Auralis: artist verification + admin panel on Primegram's Supabase
-- Adds only auralis_* tables and auralis_* functions. Reuses Primegram's
-- public.profiles, public.has_role, public.is_minor_admin, public.is_staff_user,
-- public.connect_banned, public.admin_set_blue_tick and public.user_bans.
-- Nothing is trusted from the client: every admin function checks the
-- caller's Primegram staff role itself. Safe to run twice.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Verification requests: an artist asks to be verified
-- ---------------------------------------------------------------------
create table if not exists public.auralis_verification_requests (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.auralis_artists(user_id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  act_type text not null default 'artist' check (act_type in ('artist', 'producer', 'dj', 'band', 'label')),
  legal_name text check (legal_name is null or char_length(btrim(legal_name)) between 1 and 80),
  links jsonb not null default '[]'::jsonb check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 5),
  proof_urls jsonb not null default '[]'::jsonb check (jsonb_typeof(proof_urls) = 'array' and jsonb_array_length(proof_urls) <= 3),
  note text check (note is null or char_length(note) <= 600),
  admin_note text check (admin_note is null or char_length(admin_note) <= 600),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists auralis_verification_artist_idx on public.auralis_verification_requests (artist_id, created_at desc);
create index if not exists auralis_verification_pending_idx on public.auralis_verification_requests (created_at desc) where status = 'pending';
create unique index if not exists auralis_verification_one_pending on public.auralis_verification_requests (artist_id) where status = 'pending';

-- ---------------------------------------------------------------------
-- 2. Admin activity log (who approved, ticked, banned, hid what)
-- ---------------------------------------------------------------------
create table if not exists public.auralis_admin_log (
  id bigserial primary key,
  actor uuid not null references auth.users(id) on delete cascade,
  action text not null,
  target_user uuid,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists auralis_admin_log_created_idx on public.auralis_admin_log (created_at desc);

-- ---------------------------------------------------------------------
-- 3. Helpers
-- ---------------------------------------------------------------------
-- 'admin' | 'minor' | null for the signed-in caller (never for anonymous sessions).
create or replace function public.auralis_admin_level()
returns text language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() is null then null
    when coalesce(auth.jwt() ->> 'is_anonymous', 'false')::boolean then null
    when public.auralis_is_admin(auth.uid()) then 'admin'
    when public.is_minor_admin(auth.uid()) then 'minor'
    else null end
$$;

create or replace function public._auralis_admin_log(_action text, _target uuid, _id text, _details jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.auralis_admin_log (actor, action, target_user, target_id, details)
  values (
    auth.uid(), _action, _target, _id,
    coalesce(_details, '{}'::jsonb) || jsonb_build_object(
      'by', (select username from public.profiles where user_id = auth.uid()),
      'who', case when _target is null then null else (select username from public.profiles where user_id = _target) end
    )
  );
end $$;

-- ---------------------------------------------------------------------
-- 4. Staff RPCs (the admin panel calls these)
-- ---------------------------------------------------------------------
-- What the signed-in caller may do in the Auralis admin panel.
create or replace function public.auralis_admin_me()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('level', public.auralis_admin_level())
  where public.auralis_admin_level() is not null
$$;

create or replace function public.auralis_admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare res jsonb;
begin
  if public.auralis_admin_level() is null then raise exception 'Admins only' using errcode = '42501'; end if;
  select jsonb_build_object(
    'artists', (select count(*) from public.auralis_artists),
    'verified_artists', (select count(*) from public.auralis_artists where verified),
    'pending_requests', (select count(*) from public.auralis_verification_requests where status = 'pending'),
    'tracks_live', (select count(*) from public.auralis_tracks where status = 'live'),
    'tracks_hidden', (select count(*) from public.auralis_tracks where status = 'hidden'),
    'tracks_removed', (select count(*) from public.auralis_tracks where status = 'removed'),
    'total_plays', (select coalesce(sum(play_count), 0) from public.auralis_tracks),
    'banned_users', (select count(*) from public.user_bans where expires_at is null or expires_at > now())
  ) into res;
  return res;
end $$;

-- Approve (verify + blue tick) or decline a verification request.
create or replace function public.auralis_admin_review_verification(_id uuid, _approve boolean, _note text)
returns void language plpgsql security definer set search_path = public as $$
declare
  r public.auralis_verification_requests;
begin
  if public.auralis_admin_level() is null then raise exception 'Admins only' using errcode = '42501'; end if;
  select * into r from public.auralis_verification_requests where id = _id for update;
  if not found then raise exception 'That request no longer exists'; end if;
  if r.status <> 'pending' then raise exception 'That request was already reviewed'; end if;

  if _approve then
    update public.auralis_artists set verified = true where user_id = r.artist_id;
    -- Same blue tick as Primegram: profiles.is_verified, granted through Primegram's own guard.
    perform public.admin_set_blue_tick(r.artist_id, true);
    update public.auralis_verification_requests
      set status = 'approved', admin_note = nullif(btrim(coalesce(_note, '')), ''), reviewed_by = auth.uid(), reviewed_at = now()
      where id = _id;
    perform public._auralis_admin_log('verification_approved', r.artist_id, _id::text, jsonb_build_object('act_type', r.act_type));
  else
    if _note is null or char_length(btrim(_note)) < 3 then raise exception 'Tell the artist why it was declined'; end if;
    if char_length(_note) > 600 then raise exception 'Keep the note under 600 characters'; end if;
    update public.auralis_verification_requests
      set status = 'rejected', admin_note = btrim(_note), reviewed_by = auth.uid(), reviewed_at = now()
      where id = _id;
    perform public._auralis_admin_log('verification_rejected', r.artist_id, _id::text, jsonb_build_object('reason', left(btrim(_note), 200)));
  end if;
end $$;

-- Give or remove an artist's blue tick (Auralis artist page + Primegram profile).
create or replace function public.auralis_admin_set_tick(_user uuid, _on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.auralis_admin_level() is null then raise exception 'Admins only' using errcode = '42501'; end if;
  if not exists (select 1 from public.auralis_artists where user_id = _user) then raise exception 'That account is not an Auralis artist'; end if;
  update public.auralis_artists set verified = coalesce(_on, false) where user_id = _user;
  perform public.admin_set_blue_tick(_user, coalesce(_on, false));
  if coalesce(_on, false) then
    update public.auralis_verification_requests
      set status = 'approved', admin_note = coalesce(nullif(btrim(admin_note), ''), 'Approved by admin'), reviewed_by = auth.uid(), reviewed_at = now()
      where artist_id = _user and status = 'pending';
  end if;
  perform public._auralis_admin_log(case when coalesce(_on, false) then 'blue_tick_granted' else 'blue_tick_removed' end, _user, null, '{}'::jsonb);
end $$;

-- Ban an account (Primegram's user_bans, so every Empire app sees it) and take their live songs down.
create or replace function public.auralis_admin_ban(_user uuid, _reason text, _days integer)
returns void language plpgsql security definer set search_path = public as $$
declare _expires timestamptz;
begin
  if public.auralis_admin_level() is null then raise exception 'Admins only' using errcode = '42501'; end if;
  if _user is null or _user = auth.uid() then raise exception 'You cannot ban yourself'; end if;
  if not exists (select 1 from public.profiles where user_id = _user) then raise exception 'No such user'; end if;
  if public.is_staff_user(_user) then raise exception 'Staff accounts cannot be banned here'; end if;
  if _reason is null or char_length(btrim(_reason)) < 3 then raise exception 'Give a reason for the ban'; end if;
  if char_length(_reason) > 300 then raise exception 'Keep the reason under 300 characters'; end if;
  if _days is not null and (_days < 1 or _days > 3650) then raise exception 'Choose a ban between 1 and 3650 days'; end if;
  _expires := case when _days is null then null else now() + make_interval(days => _days) end;

  insert into public.user_bans (user_id, reason, banned_by, banned_at, expires_at)
  values (_user, btrim(_reason), auth.uid(), now(), _expires)
  on conflict (user_id) do update
    set reason = excluded.reason, banned_by = excluded.banned_by, banned_at = excluded.banned_at, expires_at = excluded.expires_at;

  update public.auralis_tracks set status = 'hidden' where artist_id = _user and status = 'live';
  perform public._auralis_admin_log('user_banned', _user, null, jsonb_build_object('reason', btrim(_reason), 'days', _days));
end $$;

create or replace function public.auralis_admin_unban(_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.auralis_admin_level() is null then raise exception 'Admins only' using errcode = '42501'; end if;
  delete from public.user_bans where user_id = _user;
  if not found then raise exception 'That account is not banned'; end if;
  perform public._auralis_admin_log('user_unbanned', _user, null, '{}'::jsonb);
end $$;

-- Hide, remove or restore a song.
create or replace function public.auralis_admin_set_track_status(_track uuid, _status text)
returns void language plpgsql security definer set search_path = public as $$
declare t record;
begin
  if public.auralis_admin_level() is null then raise exception 'Admins only' using errcode = '42501'; end if;
  if _status is null or _status not in ('live', 'hidden', 'removed') then raise exception 'Unknown song status'; end if;
  select id, artist_id, title, status into t from public.auralis_tracks where id = _track for update;
  if not found then raise exception 'That song no longer exists'; end if;
  if t.status = _status then return; end if;
  update public.auralis_tracks set status = _status where id = _track;
  perform public._auralis_admin_log('track_' || _status, t.artist_id, _track::text, jsonb_build_object('title', t.title, 'from', t.status));
end $$;

-- Find accounts by username, display name or user id (bans + ticks are done from there).
create or replace function public.auralis_admin_find_users(_q text)
returns table (
  user_id uuid, username text, display_name text, avatar_url text,
  blue_tick boolean, is_artist boolean, artist_verified boolean,
  banned boolean, ban_reason text, ban_until timestamptz
) language plpgsql stable security definer set search_path = public as $$
declare q text := btrim(coalesce(_q, ''));
begin
  if public.auralis_admin_level() is null then raise exception 'Admins only' using errcode = '42501'; end if;
  if char_length(q) < 2 then return; end if;
  q := replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_');
  return query
    select p.user_id, p.username, p.display_name, p.avatar_url,
      coalesce(p.is_verified, false),
      (a.user_id is not null),
      coalesce(a.verified, false),
      (b.user_id is not null and (b.expires_at is null or b.expires_at > now())),
      b.reason,
      b.expires_at
    from public.profiles p
    left join public.auralis_artists a on a.user_id = p.user_id
    left join public.user_bans b on b.user_id = p.user_id
    where p.username ilike '%' || q || '%' escape '\'
       or p.display_name ilike '%' || q || '%' escape '\'
       or p.user_id::text = btrim(_q)
    order by (a.user_id is not null) desc, p.username
    limit 20;
end $$;

create or replace function public.auralis_admin_list_bans()
returns table (
  user_id uuid, username text, display_name text, avatar_url text,
  reason text, banned_at timestamptz, expires_at timestamptz, banned_by text, is_artist boolean
) language plpgsql stable security definer set search_path = public as $$
begin
  if public.auralis_admin_level() is null then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
    select b.user_id, p.username, p.display_name, p.avatar_url,
      b.reason, b.banned_at, b.expires_at,
      (select pr.username from public.profiles pr where pr.user_id = b.banned_by),
      (a.user_id is not null)
    from public.user_bans b
    left join public.profiles p on p.user_id = b.user_id
    left join public.auralis_artists a on a.user_id = b.user_id
    where b.expires_at is null or b.expires_at > now()
    order by b.banned_at desc
    limit 100;
end $$;

-- ---------------------------------------------------------------------
-- 5. Artist action: send a verification request
-- ---------------------------------------------------------------------
create or replace function public.auralis_request_verification(
  _act_type text, _legal_name text, _links jsonb, _proof_urls jsonb, _note text
) returns public.auralis_verification_requests
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  v_links jsonb := coalesce(_links, '[]'::jsonb);
  v_proofs jsonb := coalesce(_proof_urls, '[]'::jsonb);
  v_item text;
  v_verified boolean;
  recent integer;
  row public.auralis_verification_requests;
begin
  if not public.auralis_can_act() then raise exception 'Sign in first' using errcode = '42501'; end if;
  select verified into v_verified from public.auralis_artists where user_id = me;
  if not found then raise exception 'Make your artist page first'; end if;
  if v_verified then raise exception 'You are already a verified artist'; end if;

  if _act_type is null or _act_type not in ('artist', 'producer', 'dj', 'band', 'label') then raise exception 'Choose what you do'; end if;
  if jsonb_typeof(v_links) <> 'array' or jsonb_array_length(v_links) > 5 then raise exception 'Add up to 5 links'; end if;
  if jsonb_typeof(v_proofs) <> 'array' or jsonb_array_length(v_proofs) > 3 then raise exception 'Add up to 3 screenshots'; end if;
  if jsonb_array_length(v_links) = 0 and jsonb_array_length(v_proofs) = 0 then raise exception 'Add a link or a screenshot so an admin can verify you'; end if;

  for v_item in select jsonb_array_elements_text(v_links) loop
    if char_length(v_item) > 300 or v_item !~* '^https://[^\s]+$' then raise exception 'Links must start with https://'; end if;
  end loop;
  for v_item in select jsonb_array_elements_text(v_proofs) loop
    if position(('/auralis/' || me::text || '/proof/') in v_item) = 0 then raise exception 'That screenshot is not yours'; end if;
  end loop;

  if _legal_name is not null and char_length(btrim(_legal_name)) > 80 then raise exception 'Keep your name under 80 characters'; end if;
  if _note is not null and char_length(btrim(_note)) > 600 then raise exception 'Keep your note under 600 characters'; end if;

  if exists (select 1 from public.auralis_verification_requests where artist_id = me and status = 'pending') then
    raise exception 'You already have a request under review';
  end if;
  select count(*) into recent from public.auralis_verification_requests where artist_id = me and created_at > now() - interval '1 day';
  if recent >= 3 then raise exception 'You can send up to 3 requests a day'; end if;

  insert into public.auralis_verification_requests (artist_id, act_type, legal_name, links, proof_urls, note)
  values (me, _act_type, nullif(btrim(coalesce(_legal_name, '')), ''), v_links, v_proofs, nullif(btrim(coalesce(_note, '')), ''))
  returning * into row;
  return row;
end $$;

-- ---------------------------------------------------------------------
-- 6. Row level security
-- ---------------------------------------------------------------------
alter table public.auralis_verification_requests enable row level security;
alter table public.auralis_admin_log enable row level security;

drop policy if exists "own or staff read requests" on public.auralis_verification_requests;
create policy "own or staff read requests" on public.auralis_verification_requests for select to authenticated
  using (artist_id = auth.uid() or public.auralis_admin_level() is not null);

drop policy if exists "staff read admin log" on public.auralis_admin_log;
create policy "staff read admin log" on public.auralis_admin_log for select to authenticated
  using (public.auralis_admin_level() is not null);

-- Staff can see hidden and removed songs in the admin panel.
drop policy if exists "live tracks are public" on public.auralis_tracks;
create policy "live tracks are public" on public.auralis_tracks for select
  using (status = 'live' or artist_id = auth.uid() or public.auralis_is_admin(auth.uid()) or public.is_staff_user(auth.uid()));

revoke all on public.auralis_verification_requests, public.auralis_admin_log from anon, authenticated;
grant select on public.auralis_verification_requests, public.auralis_admin_log to authenticated;

-- ---------------------------------------------------------------------
-- 7. Function permissions
-- ---------------------------------------------------------------------
revoke all on function public._auralis_admin_log(text, uuid, text, jsonb) from public, anon, authenticated;

revoke execute on function
  public.auralis_admin_me(),
  public.auralis_admin_overview(),
  public.auralis_admin_review_verification(uuid, boolean, text),
  public.auralis_admin_set_tick(uuid, boolean),
  public.auralis_admin_ban(uuid, text, integer),
  public.auralis_admin_unban(uuid),
  public.auralis_admin_set_track_status(uuid, text),
  public.auralis_admin_find_users(text),
  public.auralis_admin_list_bans(),
  public.auralis_request_verification(text, text, jsonb, jsonb, text)
from public, anon;

grant execute on function
  public.auralis_admin_level(),
  public.auralis_admin_me(),
  public.auralis_admin_overview(),
  public.auralis_admin_review_verification(uuid, boolean, text),
  public.auralis_admin_set_tick(uuid, boolean),
  public.auralis_admin_ban(uuid, text, integer),
  public.auralis_admin_unban(uuid),
  public.auralis_admin_set_track_status(uuid, text),
  public.auralis_admin_find_users(text),
  public.auralis_admin_list_bans(),
  public.auralis_request_verification(text, text, jsonb, jsonb, text)
to authenticated;
