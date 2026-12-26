/**
 * Prime Pay, Aurora Empire's wallet, lives at https://auroraprime.co.ke/primepay on the same
 * site as Auralis, so the same Primegram sign-in works there. These links open it from Auralis.
 */
export const PRIME_PAY_URL = (process.env.NEXT_PUBLIC_PRIME_PAY_URL ?? '/primepay').replace(/\/$/, '');

export const walletUrl = () => `${PRIME_PAY_URL}/`;

/** Tip an artist: Prime Pay's tip screen, which comes back here afterwards. */
export function tipUrl(username: string, trackId?: string): string {
  const back = typeof window !== 'undefined' ? window.location.href : '';
  const q = new URLSearchParams({ app: 'auralis' });
  if (trackId) q.set('track', trackId);
  if (back) q.set('back', back);
  return `${PRIME_PAY_URL}/tip/${encodeURIComponent(username)}?${q.toString()}`;
}
