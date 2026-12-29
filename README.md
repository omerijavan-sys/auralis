# Auralis

Music with an aura. A next-generation music app by Aurora Empire: the world's independent
music from the Audius open catalogue, Auralis Originals uploaded by artists, tips by Prime Pay,
and listening together live. Dark liquid-glass design.

## What's in it

- **Home**: Vibe Radio stations, world chart, Auralis Originals, Hot in Africa, top 10, trending playlists.
- **Player**: floating glass dock; full-screen player with a live aura that reads the music (Web Audio
  analyser), colours taken from the cover, Aura FX (EQ presets, bass/voice/sparkle, 8D Orbit, Wide Stage),
  sleep timer with fade-out, lock-screen controls (Media Session), keyboard shortcuts.
- **Vibe Radio + Autoplay**: endless queues that refill from the catalogue and never stop.
- **Listen Together**: rooms with a 6-letter code. Host broadcasts the song and position over Supabase
  Realtime; everyone follows within a second. Live emoji reactions and chat. No tables needed.
- **Your Aura**: minutes, streak, top artists, your sound, level from Spark to Supernova, and a
  story-size share card.
- **Library**: liked songs, playlists, followed artists, history. Works signed out (on the device);
  signed in, it's backed up to `auralis_libraries`.
- **Artist Studio**: Primegram account becomes an artist page, uploads songs and covers straight to R2,
  sees plays and likes. Every Original, artist page and the player has a Prime Pay **Tip** button.
  A **Verification** tab lets the artist send links and screenshots to the admins; unverified artists
  can still upload, verification is what earns the blue tick.
- **Auralis Admin** (`/admin`, visible to Primegram admins and moderators): review verification
  requests (approve grants the blue tick on Auralis and the Primegram profile, decline sends a note),
  give or remove blue ticks, hide / remove / restore songs, search any Primegram account to ban or
  unban it, see active bans and the admin activity log.

## Music sources and rights

- World catalogue: [Audius API](https://docs.audius.org/developers/api) (free, artists license their own uploads).
  Calls go from the browser to a discovery node; app name `AURALIS`.
- Auralis Originals: uploaded by artists, who confirm they own the rights. Admins can hide a song
  (`status = 'hidden'`). No major-label catalogue is used.

## Database

`supabase/migrations/20261226120000_auralis.sql` adds only `auralis_*` tables and functions to
Primegram's Supabase. Tested on Postgres 16 with a Primegram stand-in: uploads must be the artist's own
files, plays count once per listener per 10 minutes (signed-out plays capped), likes are one per
listener, artists can't change counts or badges, banned accounts can't act.

`supabase/migrations/20261229120000_auralis_verification_admin.sql` adds `auralis_verification_requests`
(one pending request per artist, max 5 links, max 3 own screenshots, 3 requests a day) and
`auralis_admin_log`, plus staff RPCs: `auralis_admin_me`, `auralis_admin_overview`,
`auralis_admin_review_verification`, `auralis_admin_set_tick`, `auralis_admin_ban`,
`auralis_admin_unban`, `auralis_admin_set_track_status`, `auralis_admin_find_users`,
`auralis_admin_list_bans` and the artist RPC `auralis_request_verification`. Every admin RPC checks
the caller's Primegram staff role itself (`has_role(uid, 'admin')` or `is_minor_admin(uid)`); the
browser role flag only decides what UI to show. Staff may not ban staff, blue ticks go through
Primegram's `admin_set_blue_tick`, bans are written to Primegram's `user_bans` (and hide the artist's
live songs), and artists can only read their own requests. Safe to run twice. Run it in Supabase's
SQL editor on the Primegram project; the admin panel shows a notice until it is applied.

## Run

```bash
npm install
cp .env.example .env.local   # fill in
npm run dev                  # http://localhost:3000
NEXT_PUBLIC_AURALIS_DEMO=1 npm run dev   # sample songs, no keys needed
```

Hosting: served from the root of `https://auralis.auroraprime.co.ke` (basePath empty).
