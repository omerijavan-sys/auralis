import type {
  AdminArtist, AdminLogRow, AdminOverview, AdminTrack, BanRow, FoundUser, VerificationRequest,
} from './admin-types';

/** Sample data for NEXT_PUBLIC_AURALIS_DEMO=1 (design previews only). */
const ago = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();

export const demoOverview: AdminOverview = {
  artists: 128, verified_artists: 34, pending_requests: 2,
  tracks_live: 412, tracks_hidden: 6, tracks_removed: 3, total_plays: 184320, banned_users: 2,
};

export const demoRequests: VerificationRequest[] = [
  {
    id: 'req-1', artist_id: 'u-1', status: 'pending', act_type: 'artist', legal_name: 'Amina Wanjiku',
    links: ['https://open.spotify.com/artist/aminaluna', 'https://instagram.com/aminaluna'],
    proof_urls: [], note: 'Afro-fusion singer from Nairobi. Two EPs out and 40k monthly listeners.',
    admin_note: null, reviewed_by: null, reviewed_at: null, created_at: ago(42),
    artist: { stage_name: 'Amina Luna', username: 'aminaluna', avatar_url: null, verified: false },
  },
  {
    id: 'req-2', artist_id: 'u-2', status: 'pending', act_type: 'producer', legal_name: null,
    links: ['https://youtube.com/@kidanebeats'],
    proof_urls: [], note: 'Producer credits on three released singles, beats on YouTube.',
    admin_note: null, reviewed_by: null, reviewed_at: null, created_at: ago(60 * 9),
    artist: { stage_name: 'Kidane Beats', username: 'kidanebeats', avatar_url: null, verified: false },
  },
  {
    id: 'req-0', artist_id: 'u-3', status: 'rejected', act_type: 'dj', legal_name: null,
    links: ['https://soundcloud.com/djmaja'],
    proof_urls: [], note: 'Club DJ in Mombasa.',
    admin_note: 'Add a recent set recording or a promoter reference so we can confirm your gigs.',
    reviewed_by: 'adm-1', reviewed_at: daysAgo(3), created_at: daysAgo(4),
    artist: { stage_name: 'DJ Maja', username: 'djmaja', avatar_url: null, verified: false },
  },
];

export const demoArtists: AdminArtist[] = [
  { user_id: 'u-3', stage_name: 'MR. AURA', username: 'javaprime', avatar_url: null, verified: true, created_at: daysAgo(120) },
  { user_id: 'u-1', stage_name: 'Amina Luna', username: 'aminaluna', avatar_url: null, verified: false, created_at: daysAgo(9) },
  { user_id: 'u-2', stage_name: 'Kidane Beats', username: 'kidanebeats', avatar_url: null, verified: false, created_at: daysAgo(6) },
  { user_id: 'u-4', stage_name: 'Sauti Collective', username: 'sauticollective', avatar_url: null, verified: true, created_at: daysAgo(40) },
];

export const demoTracks: AdminTrack[] = [
  {
    id: 't-1', artist_id: 'u-3', title: 'Neon Zamani', genre: 'Afrobeats', cover_url: null, duration_s: 212,
    play_count: 48210, like_count: 3120, status: 'live', created_at: daysAgo(2),
    artist: { stage_name: 'MR. AURA', username: 'javaprime', verified: true },
  },
  {
    id: 't-2', artist_id: 'u-4', title: 'Kaskazi', genre: 'Afro fusion', cover_url: null, duration_s: 245,
    play_count: 12980, like_count: 940, status: 'live', created_at: daysAgo(5),
    artist: { stage_name: 'Sauti Collective', username: 'sauticollective', verified: true },
  },
  {
    id: 't-3', artist_id: 'u-1', title: 'Midnight Soda', genre: 'R&B', cover_url: null, duration_s: 198,
    play_count: 304, like_count: 21, status: 'hidden', created_at: daysAgo(7),
    artist: { stage_name: 'Amina Luna', username: 'aminaluna', verified: false },
  },
  {
    id: 't-4', artist_id: 'u-2', title: 'Signal', genre: 'Amapiano', cover_url: null, duration_s: 233,
    play_count: 88, like_count: 9, status: 'removed', created_at: daysAgo(10),
    artist: { stage_name: 'Kidane Beats', username: 'kidanebeats', verified: false },
  },
];

export const demoFoundUsers: FoundUser[] = [
  { user_id: 'u-1', username: 'aminaluna', display_name: 'Amina W.', avatar_url: null, blue_tick: false, is_artist: true, artist_verified: false, banned: false, ban_reason: null, ban_until: null },
  { user_id: 'u-5', username: 'badactor', display_name: 'Bad Actor', avatar_url: null, blue_tick: false, is_artist: false, artist_verified: false, banned: true, ban_reason: 'Spam uploads and fake tips links', ban_until: null },
  { user_id: 'u-3', username: 'javaprime', display_name: 'Java Prime', avatar_url: null, blue_tick: true, is_artist: true, artist_verified: true, banned: false, ban_reason: null, ban_until: null },
];

export const demoBans: BanRow[] = [
  { user_id: 'u-5', username: 'badactor', display_name: 'Bad Actor', avatar_url: null, reason: 'Spam uploads and fake tips links', banned_at: daysAgo(1), expires_at: null, banned_by: 'javaprime', is_artist: false },
  { user_id: 'u-6', username: 'tempo25', display_name: 'Tempo', avatar_url: null, reason: 'Repeated copyright strikes', banned_at: daysAgo(4), expires_at: new Date(Date.now() + 26 * 86_400_000).toISOString(), banned_by: 'javaprime', is_artist: true },
];

export const demoLog: AdminLogRow[] = [
  { id: 6, actor: 'adm-1', action: 'verification_approved', target_user: 'u-4', target_id: 'req-9', details: { who: 'sauticollective', by: 'javaprime', act_type: 'band' }, created_at: daysAgo(1) },
  { id: 5, actor: 'adm-1', action: 'user_banned', target_user: 'u-5', target_id: null, details: { who: 'badactor', by: 'javaprime', reason: 'Spam uploads and fake tips links', days: null }, created_at: daysAgo(1) },
  { id: 4, actor: 'adm-1', action: 'verification_rejected', target_user: 'u-3', target_id: 'req-0', details: { who: 'djmaja', by: 'javaprime', reason: 'Add a recent set recording or a promoter reference.' }, created_at: daysAgo(3) },
  { id: 3, actor: 'adm-1', action: 'track_hidden', target_user: 'u-1', target_id: 't-3', details: { who: 'aminaluna', by: 'javaprime', title: 'Midnight Soda', from: 'live' }, created_at: daysAgo(3) },
  { id: 2, actor: 'adm-1', action: 'blue_tick_granted', target_user: 'u-4', target_id: null, details: { who: 'sauticollective', by: 'javaprime' }, created_at: daysAgo(4) },
  { id: 1, actor: 'adm-1', action: 'user_unbanned', target_user: 'u-6', target_id: null, details: { who: 'tempo25', by: 'javaprime' }, created_at: daysAgo(5) },
];
