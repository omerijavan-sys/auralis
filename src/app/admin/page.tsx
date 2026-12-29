import type { Metadata } from 'next';
import { AdminPanel } from '@/components/admin/AdminPanel';

export const metadata: Metadata = {
  title: 'Admin',
  description: 'Verify Auralis artists, manage blue ticks, songs and bans.',
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminPanel />;
}
