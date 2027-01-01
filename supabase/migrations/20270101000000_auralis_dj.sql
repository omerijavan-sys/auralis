-- Aurora AI DJ: a ceiling on how often the DJ asks the AI, so a stranger can't drain the server's AI keys.
create table if not exists public.auralis_dj_uses (who text not null, at timestamptz not null default now());
create index if not exists auralis_dj_uses_who on public.auralis_dj_uses (who, at desc);
create index if not exists auralis_dj_uses_at on public.auralis_dj_uses (at desc);
alter table public.auralis_dj_uses enable row level security;
revoke all on public.auralis_dj_uses from anon, authenticated;

create or replace function public.auralis_dj_turn(_who text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  delete from public.auralis_dj_uses where at < now() - interval '1 day';
  if (select count(*) from public.auralis_dj_uses where who = _who and at > now() - interval '1 hour') >= 40
     or (select count(*) from public.auralis_dj_uses) >= 3000 then
    return false;
  end if;
  insert into public.auralis_dj_uses (who) values (_who);
  return true;
end $$;
revoke all on function public.auralis_dj_turn(text) from public, anon, authenticated;
grant execute on function public.auralis_dj_turn(text) to service_role;
