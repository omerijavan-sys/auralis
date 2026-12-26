/** Listen Together room codes: short, easy to say out loud, no look-alike letters. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function newRoomCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}

export const isRoomCode = (s: string) => /^[A-Z2-9]{6}$/.test(s);
