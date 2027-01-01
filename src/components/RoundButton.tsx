import type { ButtonHTMLAttributes, ReactNode } from 'react';
import clsx from 'clsx';

/** A small round button with only an icon; the name is read out and shown on hover. */
export function RoundButton({ label, active, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} className={clsx('btn-glass h-11 w-11 shrink-0 rounded-full p-0', active && 'text-aura-cyan', className)} {...rest}>
      {children}
    </button>
  );
}
