import type { Metadata, Viewport } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import './globals.css';
import { PlayerProvider } from '@/components/player/PlayerProvider';
import { AuthProvider } from '@/components/AuthProvider';
import { AuroraBackdrop } from '@/components/AuroraBackdrop';
import { Shell } from '@/components/Shell';
import { DjProvider } from '@/components/dj/DjProvider';
import { OfflineReady } from '@/components/OfflineReady';
import { BASE_PATH, DEMO } from '@/lib/env';
import { demoTracks } from '@/lib/demo';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const display = Space_Grotesk({ subsets: ['latin'], variable: '--font-display', weight: ['500', '600', '700'], display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Auralis: music with an aura', template: '%s · Auralis' },
  description: 'Stream the world\u2019s independent music, discover African artists first, tip them directly, and listen together live. By Aurora Empire.',
  manifest: `${BASE_PATH}/manifest.webmanifest`,
  icons: { icon: `${BASE_PATH}/icon.svg`, apple: `${BASE_PATH}/icon-512.png` },
  appleWebApp: { capable: true, title: 'Auralis', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = {
  themeColor: '#04030a',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${display.variable}`}>
      <body className="font-sans">
        <AuthProvider>
          <PlayerProvider seed={DEMO ? demoTracks(12, 'now') : undefined}>
            <AuroraBackdrop />
            <DjProvider>
              <Shell>{children}</Shell>
            </DjProvider>
            <OfflineReady />
          </PlayerProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
