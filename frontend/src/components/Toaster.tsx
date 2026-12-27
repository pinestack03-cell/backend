import { useEffect, useState } from 'react';
import { CheckCircle, Info, X, XCircle } from '@phosphor-icons/react';
import {
  dismissToast,
  pauseToastTimer,
  resumeToastTimer,
  subscribeToasts,
  type ToastItem,
} from '../utils/toast';

const toastStyles = {
  success: { icon: <CheckCircle size={18} weight="fill" aria-hidden="true" className="text-emerald-500" /> },
  error: { icon: <XCircle size={18} weight="fill" aria-hidden="true" className="text-red-500" /> },
  info: { icon: <Info size={18} weight="fill" aria-hidden="true" className="text-blue-500 dark:text-slate-300" /> },
};

export function Toaster() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => subscribeToasts(setToasts), []);

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed bottom-5 right-5 z-toast flex w-[340px] max-w-[calc(100vw-2.5rem)] flex-col gap-2"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          role={item.type === 'error' ? 'alert' : 'status'}
          aria-atomic="true"
          onMouseEnter={() => pauseToastTimer(item.id)}
          onMouseLeave={() => resumeToastTimer(item.id)}
          onFocus={() => pauseToastTimer(item.id)}
          onBlur={() => resumeToastTimer(item.id)}
          className="toast-enter pointer-events-auto flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white px-3.5 py-3 shadow-lifted dark:border-slate-700 dark:bg-slate-900"
        >
          <span className="mt-px shrink-0" aria-hidden="true">
            {toastStyles[item.type].icon}
          </span>
          <p className="min-w-0 flex-1 text-[13px] leading-snug text-slate-700 dark:text-slate-200">{item.message}</p>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => dismissToast(item.id)}
            className="-mr-1 -mt-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-300 dark:focus-visible:ring-slate-400/60"
          >
            <X size={13} weight="bold" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
