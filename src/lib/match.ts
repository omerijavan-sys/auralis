/**
 * What counts as what. Audius only has its own genre list (no Afrobeats, Amapiano or Gospel), so a style is found by
 * searching its words and then checking every song that comes back. A song that doesn't fit is left out: the DJ, the
 * vibe stations and "songs like this" never fill gaps with unrelated trending music.
 */
import type { Track } from './types';
import { searchTracks, trending } from './audius';
import { listOriginals } from './originals';
import { playedRecently } from './played';

/** The genres Audius actually knows. */
export const AUDIUS_GENRES = [
  'Electronic', 'Rock', 'Metal', 'Alternative', 'Hip-Hop/Rap', 'Experimental', 'Punk', 'Folk', 'Pop', 'Ambient', 'Soundtrack', 'World',
  'Jazz', 'Acoustic', 'Funk', 'R&B/Soul', 'Devotional', 'Classical', 'Reggae', 'Country', 'Blues', 'Latin', 'Lo-Fi', 'Hyperpop',
  'Dancehall', 'Techno', 'Trap', 'House', 'Tech House', 'Deep House', 'Disco', 'Electro', 'Jungle', 'Progressive House', 'Hardstyle',
  'Glitch Hop', 'Trance', 'Future Bass', 'Future House', 'Tropical House', 'Downtempo', 'Drum & Bass', 'Dubstep', 'Jersey Club',
  'Vaporwave', 'Moombahton',
];

export interface Style {
  id: string;
  label: string;
  ask: RegExp; // in a request or genre name: "the listener means this"
  words?: RegExp; // in a song's title, tags or genre: "this song is that"
  genres: string[]; // Audius genres whose songs belong
  also?: string[]; // genres a search hit for this style may have and still pass (when it has no telling words)
  queries: string[];
}

export const STYLES: Style[] = [
  { id: 'gospel', label: 'Gospel', ask: /gospel|worship|praise|devotional|injili|church|christian|spirit/i,
    words: /gospel|worship|praise|jesus|yesu|mungu|injili|h?alleluj?a?h|christ(ian|\b)|holy ?(spirit|ghost)|yahweh|bwana/i,
    genres: ['Devotional'], queries: ['gospel', 'worship', 'praise and worship', 'jesus', 'yesu', 'mungu', 'nyimbo za injili', 'gospel afro'] },
  { id: 'amapiano', label: 'Amapiano', ask: /amapiano|yanos|log ?drum|piano nights/i, words: /amapiano|yanos|log ?drum/i,
    genres: [], queries: ['amapiano', 'amapiano mix', 'yanos', 'log drum'] },
  { id: 'bongo', label: 'Bongo & Kenyan', ask: /bongo|kenya|swahili|gengetone|tanzania|kapuka|genge\b/i, words: /bongo|swahili|kenya|gengetone|tanzania|nairobi|kapuka/i,
    genres: [], queries: ['bongo flava', 'bongo', 'kenyan', 'swahili', 'gengetone'] },
  { id: 'afro', label: 'Afrobeats', ask: /afro ?(beats?|pop|fusion|heat)?\b|naija/i, words: /afro ?(beats?|pop|fusion|swing|vibe)|\bafro\b|naija/i,
    genres: [], also: ['World', 'Pop', 'R&B/Soul', 'Dancehall'], queries: ['afrobeats', 'afrobeat', 'afro pop', 'afrofusion', 'naija'] },
  { id: 'love', label: 'Love songs', ask: /love|romantic|slow ?jam|heartstrings|valentine/i, words: /love|mapenzi|romantic|heart/i,
    genres: ['R&B/Soul'], queries: ['love', 'slow jam', 'romantic rnb'] },
  { id: 'rnb', label: 'R&B', ask: /r ?& ?b|rnb|soul\b/i, genres: ['R&B/Soul'], queries: ['rnb', 'neo soul'] },
  { id: 'gym', label: 'Workout', ask: /gym|workout|training|beast|run(ning)?\b/i, words: /gym|workout|beast|drill|hype/i,
    genres: ['Trap', 'Hip-Hop/Rap', 'Drum & Bass', 'Hardstyle'], queries: ['workout', 'drill', 'gym'] },
  { id: 'hiphop', label: 'Hip-Hop', ask: /hip ?-?hop|\brap\b|drill|hype/i, words: /hip ?hop|drill|\brap\b/i, genres: ['Hip-Hop/Rap', 'Trap'], queries: ['hip hop', 'rap'] },
  { id: 'trap', label: 'Trap', ask: /\btrap\b/i, genres: ['Trap'], queries: ['trap'] },
  { id: 'focus', label: 'Focus', ask: /focus|study|concentrat|no words|instrumental|sleep|meditat/i, genres: ['Ambient', 'Lo-Fi', 'Classical', 'Downtempo'], queries: ['ambient', 'study beats', 'instrumental'] },
  { id: 'chill', label: 'Chill', ask: /chill|lo-?fi|calm|relax|float/i, words: /lo-?fi|chill/i, genres: ['Lo-Fi', 'Downtempo', 'Ambient'], queries: ['lofi', 'chill'] },
  { id: 'dancehall', label: 'Dancehall', ask: /dancehall|island wave/i, words: /dancehall|riddim/i, genres: ['Dancehall'], queries: ['dancehall', 'riddim'] },
  { id: 'reggae', label: 'Reggae', ask: /reggae|roots/i, words: /reggae/i, genres: ['Reggae'], queries: ['reggae', 'roots reggae'] },
  { id: 'house', label: 'House & club', ask: /house|club|party|dance|night out/i, genres: ['House', 'Deep House', 'Tech House', 'Progressive House', 'Disco', 'Tropical House'], queries: ['house', 'club'] },
  { id: 'jazz', label: 'Jazz', ask: /jazz/i, genres: ['Jazz'], queries: ['jazz'] },
  { id: 'pop', label: 'Pop', ask: /\bpop\b/i, genres: ['Pop'], queries: ['pop'] },
  { id: 'rock', label: 'Rock', ask: /rock|metal|punk/i, genres: ['Rock', 'Metal', 'Alternative', 'Punk'], queries: ['rock'] },
  { id: 'latin', label: 'Latin', ask: /latin|reggaeton/i, words: /latin|reggaeton/i, genres: ['Latin', 'Moombahton'], queries: ['latin', 'reggaeton'] },
];

export const styleById = (id?: string | null) => STYLES.find((s) => s.id === id) ?? null;
/** The style a request or a genre name asks for. */
export const styleOfWords = (text?: string | null) => (text ? STYLES.find((s) => s.ask.test(text)) ?? null : null);

const about = (t: Track) => `${t.title} ${t.tags ?? ''} ${t.genre ?? ''}`;
/** Which style a song is, from its own words first, then its genre. */
export function styleOfTrack(t: Track): Style | null {
  const named = STYLES.find((s) => s.words && !['love', 'gym', 'chill'].includes(s.id) && s.words.test(about(t)));
  if (named) return named;
  const g = t.genre;
  if (!g) return null;
  if (g === 'Hip-Hop/Rap') return styleById('hiphop');
  if (g === 'R&B/Soul') return styleById('rnb');
  return styleOfWords(g) ?? STYLES.find((s) => s.genres.includes(g)) ?? null;
}

/** 2: plainly this style. 1: fine. 0: does not belong. `searched` means it came back from one of the style's searches. */
export function fits(style: Style, t: Track, searched = false): 0 | 1 | 2 {
  if (style.words?.test(about(t))) return 2;
  if (t.genre && style.genres.includes(t.genre)) return style.words ? 1 : 2;
  if (searched && t.genre && style.also?.includes(t.genre)) return 1;
  return 0;
}

export function shuffled<T>(a: T[]): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

const none = () => [] as Track[];
const some = <T,>(a: T[], n: number) => shuffled(a).slice(0, n);

async function pool(style: Style, deep: boolean): Promise<{ t: Track; score: number }[]> {
  const offset = () => (deep ? Math.floor(Math.random() * 4) * 20 : 0);
  const searched = [
    ...some(style.queries, 4).map((q) => searchTracks(q, { limit: 40, offset: offset() }).catch(none)),
    ...some(style.genres, 2).map((genre) => searchTracks('', { genre, limit: 40, offset: offset() }).catch(none)),
  ];
  const charts = some(style.genres, 2).map((genre) => trending({ genre, time: some(['week', 'month', 'year'] as const as ('week' | 'month' | 'year')[], 1)[0], limit: 40 }).catch(none));
  const [a, b, own] = await Promise.all([Promise.all(searched), Promise.all(charts), listOriginals({ order: 'new', limit: 60 }).catch(none)]);
  return [
    ...a.flat().map((t) => ({ t, score: fits(style, t, true) as number })),
    ...b.flat().map((t) => ({ t, score: fits(style, t) as number })),
    ...own.map((t) => ({ t, score: fits(style, t) * 1.5 })), // our own artists first when they fit
  ].filter((x) => x.score > 0);
}

/** Keeps songs not heard lately (loosening only if too few are left), best fits first, at most two per artist. */
export function pick(scored: { t: Track; score: number }[], n: number, exclude: Set<string>): Track[] {
  const unique = new Map<string, { t: Track; score: number }>();
  const titles = new Set<string>();
  for (const x of shuffled(scored)) {
    const title = `${x.t.title}|${x.t.artist}`.toLowerCase();
    if (exclude.has(x.t.key) || unique.has(x.t.key) || titles.has(title)) continue;
    titles.add(title);
    unique.set(x.t.key, x);
  }
  const per = new Map<string, number>();
  const out: Track[] = [];
  const take = (list: { t: Track; score: number }[]) => {
    for (const { t } of list) {
      const c = per.get(t.artistHandle) ?? 0;
      if (out.length >= n) return;
      if (c >= 2 || out.includes(t)) continue;
      per.set(t.artistHandle, c + 1);
      out.push(t);
    }
  };
  const all = [...unique.values()].map((x) => ({ ...x, r: x.score + Math.random() * 1.2 })).sort((a, b) => b.r - a.r);
  for (const keep of [250, 80, 0]) {
    const heard = playedRecently(keep);
    take(all.filter((x) => !heard.has(x.t.key)));
    if (out.length >= Math.min(n, 8)) break;
  }
  return out;
}

/** Songs of one style, different each time. May return fewer than asked; never returns songs outside the style. */
export async function styleTracks(style: Style, n = 20, exclude: Set<string> = new Set()): Promise<Track[]> {
  let found = await pool(style, true);
  let out = pick(found, n, exclude);
  if (out.length < n) { found = [...found, ...(await pool(style, false))]; out = pick(found, n, exclude); }
  return out;
}
