import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

export type ToastVariant = 'error' | 'success' | 'info' | 'warning';

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastContextType {
  showToast: (message: string, variant?: ToastVariant) => void;
  dismissToast: (id: number) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef<Record<number, number>>({});

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
    const timer = timersRef.current[id];
    if (timer) {
      window.clearTimeout(timer);
      delete timersRef.current[id];
    }
  }, []);

  const showToast = useCallback(
    (message: string, variant: ToastVariant = 'error') => {
      const text = (message || '').trim();
      if (!text) return;
      const id = nextIdRef.current++;
      setToasts((prev) => [...prev.slice(-3), { id, message: text, variant }]);
      const durationMs = variant === 'error' ? 6000 : 4200;
      timersRef.current[id] = window.setTimeout(() => {
        dismissToast(id);
      }, durationMs);
    },
    [dismissToast]
  );

  useEffect(() => {
    return () => {
      Object.values(timersRef.current).forEach((t) => window.clearTimeout(t));
      timersRef.current = {};
    };
  }, []);

  const getStyles = (variant: ToastVariant) => {
    switch (variant) {
      case 'success':
        return {
          container: 'bg-emerald-50 border-emerald-300 text-emerald-950',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />,
          role: 'status' as const,
        };
      case 'warning':
        return {
          container: 'bg-amber-50 border-amber-300 text-amber-950',
          icon: <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />,
          role: 'alert' as const,
        };
      case 'info':
        return {
          container: 'bg-police-50 border-police-300 text-police-950',
          icon: <Info className="w-4 h-4 text-police-700 shrink-0 mt-0.5" aria-hidden="true" />,
          role: 'status' as const,
        };
      default:
        return {
          container: 'bg-crimson-50 border-crimson-300 text-crimson-950',
          icon: <AlertCircle className="w-4 h-4 text-crimson-700 shrink-0 mt-0.5" aria-hidden="true" />,
          role: 'alert' as const,
        };
    }
  };

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      >
        {toasts.map((toast) => {
          const style = getStyles(toast.variant);
          return (
            <div
              key={toast.id}
              role={style.role}
              className={`pointer-events-auto flex items-start gap-2.5 p-3 rounded-lg border shadow-lg text-xs font-medium leading-relaxed ${style.container}`}
            >
              {style.icon}
              <p className="flex-1 break-words">{toast.message}</p>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="p-0.5 rounded hover:bg-black/5 shrink-0 opacity-75 hover:opacity-100 transition"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextType => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
};
