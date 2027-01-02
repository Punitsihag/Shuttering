import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';

const DISMISS_KEY = 'skywinn_pwa_install_dismissed_v2';
const OPEN_EVENT = 'skywinn:open-install';
const AVAILABLE_EVENT = 'skywinn:install-available';

export function isStandaloneMode() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator?.standalone === true
  );
}

export function openInstallAppGuide() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_EVENT));
  }
}

function detectEnvironment() {
  if (typeof window === 'undefined') {
    return { isAndroid: false, isIos: false, isIosSafari: false, isInApp: false, isMobile: false };
  }
  const ua = window.navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isInApp =
    /WhatsApp|Instagram|FBAN|FBAV|FB_IAB|Messenger|Telegram|Twitter|Line\/|MicroMessenger|Snapchat|GSA\/|; wv\)/i.test(
      ua
    );
  const isIosSafari =
    isIos && !isInApp && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  const isMobile = isIos || isAndroid || /Mobi/i.test(ua);
  return { isAndroid, isIos, isIosSafari, isInApp, isMobile };
}

/**
 * Reusable always-visible button to open the install modal (or trigger native prompt directly).
 * Automatically hides itself when the site is already running as an installed app.
 */
export function InstallAppButton({ className = '', label = 'Install App', iconSize = 14, onClick }) {
  const [installed, setInstalled] = useState(() => isStandaloneMode());

  useEffect(() => {
    const onInstalled = () => setInstalled(true);
    window.addEventListener('appinstalled', onInstalled);
    return () => window.removeEventListener('appinstalled', onInstalled);
  }, []);

  if (installed) return null;

  return (
    <button
      type="button"
      onClick={() => {
        if (onClick) onClick();
        openInstallAppGuide();
      }}
      className={className}
    >
      <Download size={iconSize} />
      <span>{label}</span>
    </button>
  );
}

/**
 * Cross-platform PWA install banner + full step-by-step modal:
 *  - Uses native one-tap `beforeinstallprompt` whenever available (Android Chrome/Edge/Samsung, Desktop Chrome/Edge)
 *  - ALWAYS works on Android & iOS even when `beforeinstallprompt` has not fired (e.g. Safari, Chrome iOS, Firefox, Samsung, WhatsApp WebView)
 *  - Never permanently hides install access: any `InstallAppButton` opens the modal again.
 */
export default function InstallAppPrompt() {
  const env = useMemo(() => detectEnvironment(), []);
  const [deferredPrompt, setDeferredPrompt] = useState(
    () => (typeof window !== 'undefined' ? window.__skywinnDeferredInstallPrompt || null : null)
  );
  const [installed, setInstalled] = useState(() => isStandaloneMode());
  const [modalOpen, setModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (installed) return undefined;

    const syncPrompt = () => {
      if (window.__skywinnDeferredInstallPrompt) {
        setDeferredPrompt(window.__skywinnDeferredInstallPrompt);
      }
    };
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      window.__skywinnDeferredInstallPrompt = e;
      setDeferredPrompt(e);
    };
    const handleInstalled = () => {
      window.__skywinnDeferredInstallPrompt = null;
      setDeferredPrompt(null);
      setInstalled(true);
      setModalOpen(false);
    };
    const handleOpen = () => {
      syncPrompt();
      setModalOpen(true);
    };

    syncPrompt();
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener(AVAILABLE_EVENT, syncPrompt);
    window.addEventListener('appinstalled', handleInstalled);
    window.addEventListener(OPEN_EVENT, handleOpen);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener(AVAILABLE_EVENT, syncPrompt);
      window.removeEventListener('appinstalled', handleInstalled);
      window.removeEventListener(OPEN_EVENT, handleOpen);
    };
  }, [installed]);

  const dismissBanner = () => {
    setBannerDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const triggerNativeInstall = async () => {
    const promptEvt = deferredPrompt || window.__skywinnDeferredInstallPrompt;
    if (!promptEvt) return;
    promptEvt.prompt();
    try {
      const choice = await promptEvt.userChoice;
      if (choice?.outcome === 'accepted') {
        setInstalled(true);
        setModalOpen(false);
      }
    } finally {
      window.__skywinnDeferredInstallPrompt = null;
      setDeferredPrompt(null);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + '/dashboard/current-account');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback silently
    }
  };

  if (installed) return null;

  // Show the floating banner on ALL mobile browsers (Android & iOS) even before `beforeinstallprompt`,
  // and on desktop when `beforeinstallprompt` is ready.
  const showFloatingBanner = !bannerDismissed && !modalOpen && (Boolean(deferredPrompt) || env.isMobile);

  return (
    <>
      {showFloatingBanner && (
        <div
          className="fixed left-3 right-3 sm:left-auto sm:right-4 bottom-3 z-[90] sm:max-w-[340px] rounded-xl bg-[#01276B] text-white shadow-2xl border border-blue-300/30 p-3 flex items-center gap-3 print:hidden"
          style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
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
            <p className="text-blue-100 mt-0.5 text-[11px] leading-snug">
              {deferredPrompt
                ? 'One-tap full-screen app for Android & PC.'
                : env.isInApp
                  ? 'Open in Chrome / Safari to install app.'
                  : env.isIos
                    ? 'Add to iPhone / iPad home screen.'
                    : 'Install on Android home screen.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (deferredPrompt) triggerNativeInstall();
              else setModalOpen(true);
            }}
            className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-[11px] cursor-pointer"
          >
            <Download size={13} />
            {deferredPrompt ? 'Install' : 'How'}
          </button>
          <button
            type="button"
            onClick={dismissBanner}
            aria-label="Dismiss install prompt"
            className="shrink-0 p-1 text-blue-200 hover:text-white rounded cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-4 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Install SKYWINN App Instructions"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#01276B] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/icons/icon-192.png"
                  alt="SKYWINN"
                  className="w-11 h-11 rounded-xl bg-white p-1 shrink-0"
                />
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-extrabold leading-tight">
                    Install SKYWINN App
                  </h2>
                  <p className="text-[11px] text-blue-200">
                    Works on Android &amp; iPhone — Free &amp; instant updates
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-700">
              {deferredPrompt && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-center space-y-2.5">
                  <div className="text-emerald-900 font-bold text-xs">
                    Your browser supports one-tap installation!
                  </div>
                  <button
                    type="button"
                    onClick={triggerNativeInstall}
                    className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  >
                    <Download size={16} />
                    Install App Now
                  </button>
                </div>
              )}

              {env.isInApp && (
                <div className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 space-y-2 text-amber-950">
                  <div className="font-extrabold flex items-center gap-1.5 text-xs">
                    <ExternalLink size={14} className="text-amber-700 shrink-0" />
                    Opened inside WhatsApp / In-App Browser
                  </div>
                  <p className="text-[11px] leading-relaxed">
                    In-app browsers block app installation. Tap the{' '}
                    <strong>⋮ / ⋯ menu</strong> at the top corner and choose{' '}
                    <strong>{env.isIos ? 'Open in Safari' : 'Open in Chrome / Browser'}</strong>,
                    then install.
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] cursor-pointer"
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                    {copied ? 'Link Copied!' : 'Copy Website Link'}
                  </button>
                </div>
              )}

              {/* Android Instructions */}
              {(!env.isIos || !env.isIosSafari) && (
                <div className="border border-slate-200 rounded-xl p-3.5 space-y-2 bg-slate-50/70">
                  <div className="font-extrabold text-[#01276B] text-xs flex items-center gap-1.5">
                    <Smartphone size={14} />
                    Android (Chrome / Samsung / Edge)
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5 text-[11.5px] leading-snug">
                    <li>
                      Open this site in <strong>Google Chrome</strong>.
                    </li>
                    <li>
                      Tap the{' '}
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-200 font-bold text-slate-900">
                        <MoreVertical size={11} /> 3 dots menu
                      </span>{' '}
                      in the top-right corner.
                    </li>
                    <li>
                      Tap <strong>Install app</strong> or <strong>Add to Home screen</strong> →{' '}
                      <strong>Install</strong>.
                    </li>
                  </ol>
                </div>
              )}

              {/* iPhone / iPad Instructions */}
              <div className="border border-slate-200 rounded-xl p-3.5 space-y-2 bg-slate-50/70">
                <div className="font-extrabold text-[#01276B] text-xs flex items-center gap-1.5">
                  <Smartphone size={14} />
                  iPhone / iPad (Safari)
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-[11.5px] leading-snug">
                  <li>
                    Open this site in <strong>Safari</strong> (iPhone browser).
                  </li>
                  <li>
                    Tap the{' '}
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-blue-100 font-bold text-[#01276B]">
                      <Share size={11} /> Share
                    </span>{' '}
                    button at the bottom bar.
                  </li>
                  <li>
                    Scroll down and tap{' '}
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-200 font-bold text-slate-900">
                      <PlusSquare size={11} /> Add to Home Screen
                    </span>{' '}
                    → <strong>Add</strong>.
                  </li>
                </ol>
              </div>

              {!deferredPrompt && !env.isMobile && (
                <div className="border border-slate-200 rounded-xl p-3 text-[11px] text-slate-600 bg-white">
                  <strong>PC / Laptop (Chrome / Edge):</strong> Click the <strong>Install</strong>{' '}
                  icon inside the right side of the browser address bar.
                </div>
              )}

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-full py-2 rounded-lg bg-[#01276B] hover:bg-[#021e54] text-white font-bold text-xs cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
