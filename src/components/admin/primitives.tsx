import clsx from 'clsx';

const KINDS = {
  ok: 'bg-emerald-500/10 text-emerald-300 ring-emerald-400/20',
  error: 'bg-red-500/10 text-red-300 ring-red-400/20',
  info: 'bg-aura-cyan/10 text-aura-cyan ring-aura-cyan/20',
} as const;

export function Notice({ kind = 'ok', children }: { kind?: keyof typeof KINDS; children: React.ReactNode }) {
  return (
    <p role={kind === 'error' ? 'alert' : 'status'} className={clsx('rounded-2xl px-4 py-2.5 text-sm leading-relaxed ring-1', KINDS[kind])}>
      {children}
    </p>
  );
}
