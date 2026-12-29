export type AdminLevel = 'admin' | 'minor';
export type RequestStatus = 'pending' | 'approved' | 'rejected';
export type ActType = 'artist' | 'producer' | 'dj' | 'band' | 'label';
export type TrackStatus = 'live' | 'hidden' | 'removed';

export const ACT_TYPES: { value: ActType; label: string }[] = [
  { value: 'artist', label: 'Artist / singer' },
  { value: 'producer', label: 'Producer' },
  { value: 'dj', label: 'DJ' },
  { value: 'band', label: 'Band / group' },
  { value: 'label', label: 'Label' },
];

export const actTypeLabel = (t: string): string => ACT_TYPES.find((x) => x.value === t)?.label ?? t;

export function isMissingSchema(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const msg = error.message ?? '';
  return error.code === 'PGRST202' || error.code === '42P01' || error.code === '42883' || /could not find the function|does not exist|schema cache/i.test(msg);
}

export interface RequestArtist {
  stage_name: string;
  username: string | null;
  avatar_url: string | null;
  verified: boolean;
}

export interface VerificationRequest {
  id: string;
  artist_id: string;
  status: RequestStatus;
  act_type: ActType;
  legal_name: string | null;
  links: string[];
  proof_urls: string[];
  note: string | null;
  admin_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  artist: RequestArtist | null;
}

export interface AdminArtist {
  user_id: string;
  stage_name: string;
  username: string | null;
  avatar_url: string | null;
  verified: boolean;
  created_at: string;
}

export interface AdminTrack {
  id: string;
  artist_id: string;
  title: string;
  genre: string | null;
  cover_url: string | null;
  duration_s: number;
  play_count: number;
  like_count: number;
  status: TrackStatus;
  created_at: string;
  artist: { stage_name: string; username: string | null; verified: boolean } | null;
}

export interface FoundUser {
  user_id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  blue_tick: boolean;
  is_artist: boolean;
  artist_verified: boolean;
  banned: boolean;
  ban_reason: string | null;
  ban_until: string | null;
}

export interface BanRow {
  user_id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  reason: string | null;
  banned_at: string;
  expires_at: string | null;
  banned_by: string | null;
  is_artist: boolean;
}

export interface AdminLogRow {
  id: number;
  actor: string;
  action: string;
  target_user: string | null;
  target_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface AdminOverview {
  artists: number;
  verified_artists: number;
  pending_requests: number;
  tracks_live: number;
  tracks_hidden: number;
  tracks_removed: number;
  total_plays: number;
  banned_users: number;
}

const LOG_LABELS: Record<string, string> = {
  verification_approved: 'Approved a verification',
  verification_rejected: 'Declined a verification',
  blue_tick_granted: 'Gave a blue tick',
  blue_tick_removed: 'Removed a blue tick',
  user_banned: 'Banned an account',
  user_unbanned: 'Lifted a ban',
  track_live: 'Restored a song',
  track_hidden: 'Hid a song',
  track_removed: 'Removed a song',
};

export const logLabel = (action: string): string => LOG_LABELS[action] ?? action.replace(/_/g, ' ');

/** Adds https:// to a pasted link if it has no scheme. */
export function normalizeLink(input: string): string {
  const s = input.trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  return `https://${s.replace(/^\/+/, '')}`;
}
