import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="glass mx-auto mt-16 max-w-md rounded-[28px] p-8 text-center">
      <p className="h-display text-5xl text-aura">404</p>
      <p className="mt-2 text-soft">This page lost its aura.</p>
      <Link href="/" className="btn-light mt-5">Back to the music</Link>
    </div>
  );
}
