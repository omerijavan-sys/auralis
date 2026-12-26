'use client';
export default function Error({ reset }: { reset: () => void }) {
  return (
    <div className="glass mx-auto mt-16 max-w-md rounded-[28px] p-8 text-center">
      <p className="h-display text-2xl">Something skipped a beat</p>
      <p className="mt-2 text-soft">Try again in a moment.</p>
      <button onClick={reset} className="btn-light mt-5">Try again</button>
    </div>
  );
}
