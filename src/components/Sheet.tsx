'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { AnimatePresence, motion } from 'framer-motion';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';

export const menuItem = 'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-white/90 hover:bg-white/10';

/**
 * The three-dot menu. It is drawn over the whole page (bottom sheet on phones, beside the button on wide screens),
 * so no card or player can hide it.
 */
export function DotMenu({ title, buttonClass, children, onClose }: { title: string; buttonClass?: string; children: (close: () => void) => ReactNode; onClose?: () => void }) {
  const [at, setAt] = useState<{ sheet: boolean; top?: number; bottom?: number; right: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => { setAt(null); onClose?.(); };

  useEffect(() => {
    if (!at) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', esc);
    window.addEventListener('resize', close);
    return () => { window.removeEventListener('keydown', esc); window.removeEventListener('resize', close); };
  });

  const toggle = () => {
    if (at) return close();
    const r = button.current!.getBoundingClientRect();
    const right = Math.max(8, window.innerWidth - r.right);
    if (window.innerWidth < 1024) setAt({ sheet: true, right: 0 });
    else if (r.bottom < window.innerHeight / 2) setAt({ sheet: false, top: r.bottom + 4, right });
    else setAt({ sheet: false, bottom: window.innerHeight - r.top + 4, right });
  };

  return (
    <div className="relative shrink-0" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.key !== 'Escape' && e.stopPropagation()}>
      <button ref={button} type="button" className={clsx('icon-btn h-9 w-9', buttonClass)} aria-label="More" aria-expanded={!!at} onClick={toggle}>
        <MoreHorizontal className="h-5 w-5" />
      </button>
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {at && (
            <motion.div key="shade" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className={clsx('fixed inset-0 z-[90]', at.sheet && 'bg-black/60')} onClick={close} />
          )}
          {at && (
            <motion.div
              key="menu" role="menu"
              initial={at.sheet ? { y: '100%' } : { opacity: 0, scale: 0.95 }}
              animate={at.sheet ? { y: 0 } : { opacity: 1, scale: 1 }}
              exit={at.sheet ? { y: '100%' } : { opacity: 0, scale: 0.96 }}
              transition={{ duration: at.sheet ? 0.22 : 0.12 }}
              style={at.sheet ? undefined : { top: at.top, bottom: at.bottom, right: at.right }}
              className={clsx('glass-strong !fixed z-[91] overflow-y-auto p-1.5',
                at.sheet ? 'inset-x-0 bottom-0 max-h-[75vh] rounded-t-3xl pb-[max(env(safe-area-inset-bottom),12px)]' : 'max-h-[46vh] w-60 rounded-2xl')}
            >
              <p className="truncate px-3 py-2 text-sm font-semibold text-white">{title}</p>
              {children(close)}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}
