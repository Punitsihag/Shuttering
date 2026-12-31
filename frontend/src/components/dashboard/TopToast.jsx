import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

const listeners = new Set();
let toastCounter = 0;

export function showTopToast(type, message, durationMs) {
  const cleanMsg = String(message || '').trim();
  if (!cleanMsg) return;
  const id = ++toastCounter;
  const ms = durationMs ?? (type === 'error' || type === 'warning' ? 5000 : 3500);
  const payload = { id, type: type || 'info', message: cleanMsg, durationMs: ms };
  for (const fn of listeners) {
    try {
      fn(payload);
    } catch {
      // ignore listener errors
    }
  }
}

export default function TopToastHost() {
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let timer = null;
    const handler = (payload) => {
      if (timer) clearTimeout(timer);
      setToast(payload);
      timer = setTimeout(() => {
        setToast((cur) => (cur && cur.id === payload.id ? null : cur));
      }, payload.durationMs);
    };
    listeners.add(handler);
    return () => {
      if (timer) clearTimeout(timer);
      listeners.delete(handler);
    };
  }, []);

  if (!toast) return null;

  const styles =
    toast.type === 'success'
      ? {
          wrap: 'bg-emerald-600 text-white border-emerald-700',
          icon: <CheckCircle2 size={18} className="shrink-0" />,
        }
      : toast.type === 'error'
      ? {
          wrap: 'bg-red-600 text-white border-red-700',
          icon: <XCircle size={18} className="shrink-0" />,
        }
      : toast.type === 'warning'
      ? {
          wrap: 'bg-amber-500 text-white border-amber-600',
          icon: <AlertTriangle size={18} className="shrink-0" />,
        }
      : {
          wrap: 'bg-[#0b2c59] text-white border-[#081f3f]',
          icon: <Info size={18} className="shrink-0" />,
        };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 left-1/2 -translate-x-1/2 z-[250] max-w-[92vw] sm:max-w-lg w-auto pointer-events-auto"
    >
      <div
        className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-2xl text-sm font-bold ${styles.wrap}`}
      >
        {styles.icon}
        <span className="leading-snug">{toast.message}</span>
        <button
          type="button"
          aria-label="Close message"
          onClick={() => setToast(null)}
          className="ml-1 p-0.5 rounded hover:bg-white/20 cursor-pointer shrink-0"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
