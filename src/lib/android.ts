/** What the Auralis Android app adds to the page (apps/webview-apps in AURORA-EMPIRE, "player": true). */
export interface AndroidPlayer {
  update(json: string): void;
  stop(): void;
  signIn(url: string): void;
  available(): boolean;
}

export function androidPlayer(): AndroidPlayer | null {
  if (typeof window === 'undefined') return null;
  const p = (window as unknown as { AuroraPlayer?: AndroidPlayer }).AuroraPlayer;
  return p && typeof p.update === 'function' ? p : null;
}

/** Google sign-in from the app finishes in the phone's browser, then comes back to the app at auralis://auth?code=... */
export const APP_SIGN_IN_RETURN = 'https://auroraprime.co.ke/ai/auralis-auth/app';
