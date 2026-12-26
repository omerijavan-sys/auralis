import { Suspense } from 'react';
import { RoomView } from './RoomView';

export default function RoomPage({ params }: { params: { code: string } }) {
  return <Suspense><RoomView code={params.code.toUpperCase()} /></Suspense>;
}
