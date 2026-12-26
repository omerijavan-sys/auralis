export default function Loading() {
  return (
    <div className="pt-2">
      <div className="skeleton h-72 w-full rounded-[32px]" />
      <div className="mt-9 flex gap-3.5 overflow-hidden">
        {Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton aspect-square w-[164px] shrink-0 rounded-[22px] sm:w-[188px]" />)}
      </div>
    </div>
  );
}
