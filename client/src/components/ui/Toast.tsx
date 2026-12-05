'use client';

import { useEffect, useState } from 'react';
import { Toast, toast as toastStore } from '@/lib/toast';
import { AnimatePresence, m } from 'framer-motion';
import { X } from 'lucide-react';

export function ToastContainer() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    return toastStore.subscribe(setToasts);
  }, []);

  return (
    <div
      className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 pointer-events-none max-w-sm"
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((t) => (
          <m.div
            key={t.id}
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto flex items-center gap-3 bg-[#0b0b0e]/95 backdrop-blur-md border border-white/15 rounded-xl px-4 py-3 shadow-[0_14px_34px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.08)]"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#e4e4e7] shrink-0" />
            <span className="text-[12px] tracking-wide text-[#e8e8e8] leading-snug">{t.message}</span>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action!.onClick();
                  toastStore.dismiss(t.id);
                }}
                className="text-[11px] font-medium tracking-wide uppercase text-[#a1a1aa] hover:text-[#ffffff] transition-colors border-l border-white/10 pl-3 shrink-0"
              >
                {t.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => toastStore.dismiss(t.id)}
              aria-label="Dismiss notification"
              className="text-[#6b6b75] hover:text-[#e4e4e7] transition-colors p-0.5 shrink-0"
            >
              <X size={13} />
            </button>
          </m.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
