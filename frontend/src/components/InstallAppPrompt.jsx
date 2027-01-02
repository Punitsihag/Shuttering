import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

const DISMISS_KEY = 'skywinn_pwa_install_dismissed_v1';

function isStandaloneMode() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator?.standalone === true
  );
}

function isIosSafari() {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua) || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return isIos && isSafari;
}

/**
 * Clean, non-intrusive PWA install prompt:
 * - On Android / Desktop Chrome/Edge: triggers native one-tap install via `beforeinstallprompt`.
 * - On iPhone / iPad Safari: shows simple "Share -> Add to Home Screen" steps.
 * - Hidden automatically when already installed or dismissed.
 */
export default function InstallAppPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [installed, setInstalled] = useState(() => isStandaloneMode());

  useEffect(() => {
    if (installed) return undefined;

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setShowIosGuide(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    if (isIosSafari()) {
      const timer = setTimeout(() => setShowIosGuide(true), 1200);
      return () => {
        clearTimeout(timer);
        window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
        window.removeEventListener('appinstalled', handleInstalled);
      };
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, [installed]);

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try {
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        setInstalled(true);
      }
    } finally {
      setDeferredPrompt(null);
    }
  };

  if (installed || dismissed || (!deferredPrompt && !showIosGuide)) {
    return null;
  }

  return (
    <div
      className="fixed bottom-4 right-4 z-[90] max-w-[320px] rounded-xl bg-[#01276B] text-white shadow-2xl border border-blue-300/30 p-3 flex items-start gap-3 print:hidden"
      role="dialog"
      aria-label="Install SKYWINN App"
    >
      <img
        src="/icons/icon-192.png"
        alt="SKYWINN"
        className="w-10 h-10 rounded-lg bg-white p-0.5 shrink-0"
      />
      <div className="flex-1 min-w-0 text-xs">
        <div className="font-extrabold tracking-wide leading-tight">Install SKYWINN App</div>
        {deferredPrompt ? (
          <>
            <p className="text-blue-100 mt-0.5 text-[11px] leading-snug">
              Add to your home screen for full-screen fast access.
            </p>
            <button
              type="button"
              onClick={handleInstallClick}
              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-[11px] cursor-pointer"
            >
              <Download size={13} />
              Install Now
            </button>
          </>
        ) : (
          <p className="text-blue-100 mt-1 text-[11px] leading-snug">
            Tap{' '}
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/15 font-bold text-white">
              <Share size={11} /> Share
            </span>{' '}
            then <strong>Add to Home Screen</strong> on iPhone/iPad.
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss install prompt"
        className="p-1 text-blue-200 hover:text-white rounded cursor-pointer"
      >
        <X size={15} />
      </button>
    </div>
  );
}
