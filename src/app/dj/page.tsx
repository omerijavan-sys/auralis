import type { Metadata } from 'next';
import { DjView } from './DjView';

export const metadata: Metadata = { title: 'Aurora AI DJ' };

export default function DjPage() {
  return <DjView />;
}
