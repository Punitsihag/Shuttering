import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

const listeners = new Set();
const popupListeners = new Set();
let toastCounter = 0;
let popupCounter = 0;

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

/**
 * Unmistakable center-screen modal popup for critical save/update results
 * (e.g. "DATA IS NOT SAVED" on 404/500 errors, or "DATA IS SUCCESSFULLY UPDATED").
 */
export function showDataPopup(type, title, detail = '') {
  const id = ++popupCounter;
  const payload = {
    id,
    type: type || 'error',
    title: String(title || '').trim() || (type === 'error' ? 'DATA IS NOT SAVED' : 'DATA IS SUCCESSFULLY UPDATED'),
    detail: String(detail || '').trim(),
  };
  for (const fn of popupListeners) {
    try {
      fn(payload);
    } catch {
      // ignore listener errors
    }
  }
}

export default function TopToastHost() {
  const [toast, setToast] = useState(null);
  const [popup, setPopup] = useState(null);

  useEffect(() => {
    let timer = null;
    const handler = (payload) => {
      if (timer) clearTimeout(timer);
      setToast(payload);
      timer = setTimeout(() => {
        setToast((cur) => (cur && cur.id === payload.id ? null : cur));
      }, payload.durationMs);
    };
    const pHandler = (payload) => setPopup(payload);
    listeners.add(handler);
    popupListeners.add(pHandler);
    return () => {
      if (timer) clearTimeout(timer);
      listeners.delete(handler);
      popupListeners.delete(pHandler);
    };
  }, []);

  const styles =
    toast?.type === 'success'
      ? {
          wrap: 'bg-emerald-600 text-white border-emerald-700',
          icon: <CheckCircle2 size={18} className="shrink-0" />,
        }
      : toast?.type === 'error'
      ? {
          wrap: 'bg-red-600 text-white border-red-700',
          icon: <XCircle size={18} className="shrink-0" />,
        }
      : toast?.type === 'warning'
      ? {
          wrap: 'bg-amber-500 text-white border-amber-600',
          icon: <AlertTriangle size={18} className="shrink-0" />,
        }
      : {
          wrap: 'bg-[#0b2c59] text-white border-[#081f3f]',
          icon: <Info size={18} className="shrink-0" />,
        };

  return (
    <>
      {toast && (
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
      )}

      {popup && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-0 z-[300] bg-black/55 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div
              className={`px-5 py-4 flex items-center gap-3 text-white ${
                popup.type === 'success'
                  ? 'bg-emerald-600'
                  : popup.type === 'warning'
                  ? 'bg-amber-500'
                  : 'bg-red-600'
              }`}
            >
              {popup.type === 'success' ? (
                <CheckCircle2 size={24} className="shrink-0" />
              ) : popup.type === 'warning' ? (
                <AlertTriangle size={24} className="shrink-0" />
              ) : (
                <XCircle size={24} className="shrink-0" />
              )}
              <h3 className="text-base font-extrabold uppercase tracking-wide">{popup.title}</h3>
            </div>
            <div className="px-5 py-4 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {popup.detail ||
                (popup.type === 'success'
                  ? 'Your changes have been saved successfully.'
                  : 'Please check the error and try saving again. Nothing was lost from your form.')}
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                autoFocus
                onClick={() => setPopup(null)}
                className={`px-6 py-2 rounded-lg text-white text-xs font-extrabold uppercase tracking-wide cursor-pointer ${
                  popup.type === 'success'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : popup.type === 'warning'
                    ? 'bg-amber-500 hover:bg-amber-600'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
