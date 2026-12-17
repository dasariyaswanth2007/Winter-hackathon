import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { usePlatform } from '../../contexts/PlatformContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = usePlatform();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const styles =
          t.variant === 'success'
            ? 'border-emerald-200 bg-white text-emerald-900 dark:border-emerald-800 dark:bg-navy-900 dark:text-emerald-100'
            : t.variant === 'error'
              ? 'border-rose-200 bg-white text-rose-900 dark:border-rose-800 dark:bg-navy-900 dark:text-rose-100'
              : t.variant === 'warning'
                ? 'border-amber-200 bg-white text-amber-900 dark:border-amber-800 dark:bg-navy-900 dark:text-amber-100'
                : 'border-ice-200 bg-white text-navy-900 dark:border-navy-700 dark:bg-navy-900 dark:text-ice-100';

        const Icon =
          t.variant === 'success'
            ? CheckCircle2
            : t.variant === 'error' || t.variant === 'warning'
              ? AlertCircle
              : Info;

        return (
          <div
            key={t.id}
            className={`flex items-start gap-3 rounded-xl border p-3.5 shadow-elevated transition-all ${styles}`}
          >
            <Icon className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-xs opacity-80">{t.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="rounded p-0.5 opacity-60 hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

