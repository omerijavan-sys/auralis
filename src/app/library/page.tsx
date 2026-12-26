import { Suspense } from 'react';
import type { Metadata } from 'next';
import { LibraryView } from './LibraryView';

export const metadata: Metadata = { title: 'Library' };

export default function LibraryPage() {
  return <Suspense><LibraryView /></Suspense>;
}
