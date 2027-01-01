# Auralis

Music with an aura. A next-generation music app by Aurora Empire: the world's independent
music from the Audius open catalogue, Auralis Originals uploaded by artists, tips by Prime Pay,
and listening together live. Dark liquid-glass design.

## What's in it

- **Home**: Vibe Radio stations, world chart, Auralis Originals, Hot in Africa, top 10, trending playlists.
- **Player**: floating glass dock; full-screen player with a live aura that reads the music (Web Audio
  analyser), colours taken from the cover, Aura FX (EQ presets, bass/voice/sparkle, 8D Orbit, Wide Stage),
  sleep timer with fade-out, lock-screen controls (Media Session), keyboard shortcuts.
- **Aurora AI** (`supabase/functions/auralis-dj`): the DJ's sets and voice, related search words, and what should follow a song.
- **Matching** (`src/lib/match.ts`): a style's songs only; nothing unrelated is ever used to fill a set.
- **Downloads**: songs kept inside the app (IndexedDB) that play offline (`public/sw.js`).
- **Lyrics** from LRCLIB, following the song; **artist panel** on the right.
- **Vibe Radio + Autoplay**: endless queues that refill from the catalogue and never stop.
- **Playlists**: save a whole catalogue playlist to your library, queue or download all of it, reorder and
  remove songs. A picked song is followed by songs like it (genre, mood, artist); the queue survives a reload.
- **Listen Together**: rooms with a 6-letter code. Host broadcasts the song and position over Supabase
  Realtime; everyone follows within a second. Live emoji reactions and chat. No tables needed.
- **Your Aura**: minutes, streak, top artists, your sound, level from Spark to Supernova, and a
  story-size share card.
- **Library**: liked songs, playlists, followed artists, history. Works signed out (on the device);
  signed in, it's backed up to `auralis_libraries`.
- **Verification and review**: artists apply under Studio → Get verified. Verified artists (blue tick) release at once;
  everyone else's songs wait for an admin. Admins review, suspend and remove from Aurora Admin → Auralis.
- **Artist Studio**: Primegram account becomes an artist page, uploads songs and covers straight to R2,
  sees plays and likes. Every Original, artist page and the player has a Prime Pay **Tip** button.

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

## Run

```bash
npm install
cp .env.example .env.local   # fill in
npm run dev                  # http://localhost:3000
NEXT_PUBLIC_AURALIS_DEMO=1 npm run dev   # sample songs, no keys needed
```

Hosting: served from the root of `https://auralis.auroraprime.co.ke` (basePath empty).
