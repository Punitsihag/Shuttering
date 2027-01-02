import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Trash2, X, XCircle } from 'lucide-react';

const listeners = new Set();
const popupListeners = new Set();
const confirmListeners = new Set();
let toastCounter = 0;
let popupCounter = 0;
let confirmCounter = 0;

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

/**
 * Promise-based custom confirmation popup modal that works reliably across
 * PC browsers, mobile browsers, and Android WebView/APK (unlike native window.confirm).
 * Resolves true ONLY when user clicks the confirm button (e.g. "Yes, Delete").
 */
export function showConfirmPopup(message, options = {}) {
  const cleanMsg = String(message || '').trim() || 'Are you sure you want to delete this record?';
  const title =
    options.title ||
    (/delete|remove|clear|reset/i.test(cleanMsg)
      ? 'Are you sure you want to delete?'
      : 'Please Confirm');
  const confirmText = options.confirmText || (/delete|remove|clear/i.test(cleanMsg) ? 'Yes, Delete' : 'Yes, Continue');
  const cancelText = options.cancelText || 'Cancel';
  const tone = options.tone || (/delete|remove|clear|force/i.test(cleanMsg) ? 'danger' : 'warning');

  if (confirmListeners.size === 0) {
    // Safety fallback if TopToastHost isn't mounted (e.g. isolated unit test)
    return Promise.resolve(typeof window !== 'undefined' && typeof window.confirm === 'function' ? window.confirm(cleanMsg) : false);
  }

  return new Promise((resolve) => {
    const id = ++confirmCounter;
    const payload = { id, title, message: cleanMsg, confirmText, cancelText, tone, resolve };
    for (const fn of confirmListeners) {
      try {
        fn(payload);
      } catch {
        resolve(false);
      }
    }
  });
}

export default function TopToastHost() {
  const [toast, setToast] = useState(null);
  const [popup, setPopup] = useState(null);
  const [confirmState, setConfirmState] = useState(null);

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
    const cHandler = (payload) => {
      setConfirmState((prev) => {
        if (prev && typeof prev.resolve === 'function') {
          try { prev.resolve(false); } catch { /* ignore */ }
        }
        return payload;
      });
    };
    listeners.add(handler);
    popupListeners.add(pHandler);
    confirmListeners.add(cHandler);
    return () => {
      if (timer) clearTimeout(timer);
      listeners.delete(handler);
      popupListeners.delete(pHandler);
      confirmListeners.delete(cHandler);
    };
  }, []);

  useEffect(() => {
    if (!confirmState) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        const res = confirmState.resolve;
        setConfirmState(null);
        res(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmState]);

  const handleConfirmChoice = (accepted) => {
    const cur = confirmState;
    setConfirmState(null);
    if (cur && typeof cur.resolve === 'function') {
      cur.resolve(Boolean(accepted));
    }
  };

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

      {confirmState && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="global-confirm-title"
          className="fixed inset-0 z-[320] bg-black/60 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div
              className={`px-5 py-4 flex items-center gap-3 text-white ${
                confirmState.tone === 'danger' ? 'bg-red-600' : 'bg-amber-500'
              }`}
            >
              {confirmState.tone === 'danger' ? (
                <Trash2 size={22} className="shrink-0" />
              ) : (
                <AlertTriangle size={22} className="shrink-0" />
              )}
              <h3 id="global-confirm-title" className="text-base font-extrabold tracking-wide">
                {confirmState.title}
              </h3>
            </div>
            <div className="px-5 py-4 text-sm text-slate-700 leading-relaxed whitespace-pre-line font-medium">
              {confirmState.message}
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => handleConfirmChoice(false)}
                className="px-5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-extrabold uppercase tracking-wide cursor-pointer"
              >
                {confirmState.cancelText}
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => handleConfirmChoice(true)}
                className={`px-5 py-2 rounded-lg text-white text-xs font-extrabold uppercase tracking-wide cursor-pointer shadow-sm ${
                  confirmState.tone === 'danger'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-amber-500 hover:bg-amber-600'
                }`}
              >
                {confirmState.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
