-- Artists can change their name and profile. A verified artist who renames loses the tick until an admin checks the
-- new name, so the tick can't be carried over to somebody else's name.
create or replace function public.auralis_update_profile(_stage_name text, _bio text default null, _location text default null, _avatar_url text default null)
returns public.auralis_artists language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  name text := btrim(coalesce(_stage_name, ''));
  old public.auralis_artists;
  row public.auralis_artists;
begin
  if not public.auralis_can_act() or public.auralis_suspended(me) then raise exception 'You can''t change this right now' using errcode = '42501'; end if;
  select * into old from public.auralis_artists where user_id = me;
  if old.user_id is null then raise exception 'Make your artist page first'; end if;
  if char_length(name) not between 1 and 60 then raise exception 'Pick a name of 1 to 60 characters'; end if;
  if exists (select 1 from public.auralis_artists where user_id <> me and verified and lower(stage_name) = lower(name)) then
    raise exception 'A verified artist already uses that name';
  end if;
  if _avatar_url is not null and position(('/auralis/' || me::text || '/cover/') in _avatar_url) = 0 then raise exception 'That picture is not yours'; end if;
  update public.auralis_artists set
    stage_name = name,
    bio = nullif(btrim(coalesce(_bio, '')), ''),
    location = nullif(btrim(coalesce(_location, '')), ''),
    avatar_url = coalesce(_avatar_url, avatar_url),
    verified = verified and old.stage_name = name
  where user_id = me returning * into row;
  return row;
end $$;
revoke all on function public.auralis_update_profile(text, text, text, text) from public, anon;
grant execute on function public.auralis_update_profile(text, text, text, text) to authenticated;
