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

export const ANDROID_APK_URL =
  'https://github.com/Punitsihag/Shuttering/releases/latest/download/SKYWINN.apk';

const DISMISS_KEY = 'skywinn_pwa_install_dismissed_v3';
const OPEN_EVENT = 'skywinn:open-install';
const AVAILABLE_EVENT = 'skywinn:install-available';

export function isNativeApp() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.Capacitor?.isNativePlatform?.());
}

export function isStandaloneMode() {
  if (typeof window === 'undefined') return false;
  return (
    isNativeApp() ||
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator?.standalone === true
  );
}

export function openInstallAppGuide(focusPlatform = 'all') {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { platform: focusPlatform } }));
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
 * Reusable always-visible button to open the install/download modal.
 * Automatically hides itself inside the installed Android APK or PWA standalone app.
 */
export function InstallAppButton({
  className = '',
  label = 'Install App',
  iconSize = 14,
  platform = 'all',
  onClick,
}) {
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
        openInstallAppGuide(platform);
      }}
      className={className}
    >
      <Download size={iconSize} />
      <span>{label}</span>
    </button>
  );
}

/**
 * Direct Android APK download button (hosted free on GitHub Releases — no Play Store required).
 * Auto-hides when already inside the installed Android app or PWA.
 */
export function AndroidApkDownloadLink({
  className = '',
  label = 'Android App (.apk)',
  iconSize = 14,
  onClick,
}) {
  const [installed, setInstalled] = useState(() => isStandaloneMode());

  useEffect(() => {
    const onInstalled = () => setInstalled(true);
    window.addEventListener('appinstalled', onInstalled);
    return () => window.removeEventListener('appinstalled', onInstalled);
  }, []);

  if (installed) return null;

  return (
    <a
      href={ANDROID_APK_URL}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
      className={className}
    >
      <Download size={iconSize} />
      <span>{label}</span>
    </a>
  );
}

/**
 * Cross-platform mobile app banner + download modal:
 *  - Android: Direct free SKYWINN.apk download (auto-updates live from Vercel, no Play Store!)
 *    plus optional one-tap PWA install when `beforeinstallprompt` is ready.
 *  - iPhone / iPad: Free permanent Safari "Add to Home Screen" guide (Apple blocks free web .ipa downloads).
 *  - In-app browser detection (WhatsApp, Instagram, etc.) with copy-link button.
 */
export default function InstallAppPrompt() {
  const env = useMemo(() => detectEnvironment(), []);
  const [deferredPrompt, setDeferredPrompt] = useState(
    () => (typeof window !== 'undefined' ? window.__skywinnDeferredInstallPrompt || null : null)
  );
  const [installed, setInstalled] = useState(() => isStandaloneMode());
  const [modalOpen, setModalOpen] = useState(false);
  const [focusPlatform, setFocusPlatform] = useState('all'); // 'all' | 'android' | 'ios'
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
    const handleOpen = (e) => {
      syncPrompt();
      setFocusPlatform(e?.detail?.platform || 'all');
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

  const showFloatingBanner = !bannerDismissed && !modalOpen && (Boolean(deferredPrompt) || env.isMobile);

  return (
    <>
      {showFloatingBanner && (
        <div
          className="fixed left-3 right-3 sm:left-auto sm:right-4 bottom-3 z-[90] sm:max-w-[355px] rounded-xl bg-[#01276B] text-white shadow-2xl border border-blue-300/30 p-3 flex items-center gap-3 print:hidden"
          style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
          role="dialog"
          aria-label="Download SKYWINN App"
        >
          <img
            src="/icons/icon-192.png"
            alt="SKYWINN"
            className="w-10 h-10 rounded-lg bg-white p-0.5 shrink-0"
          />
          <div className="flex-1 min-w-0 text-xs">
            <div className="font-extrabold tracking-wide leading-tight">Get SKYWINN Mobile App</div>
            <p className="text-blue-100 mt-0.5 text-[11px] leading-snug">
              {env.isIos
                ? 'Free install on iPhone / iPad via Safari.'
                : 'Download free Android APK or install app.'}
            </p>
          </div>
          {env.isAndroid ? (
            <a
              href={ANDROID_APK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-[11px]"
            >
              <Download size={13} />
              APK
            </a>
          ) : (
            <button
              type="button"
              onClick={() => {
                setFocusPlatform(env.isIos ? 'ios' : 'all');
                setModalOpen(true);
              }}
              className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-[11px] cursor-pointer"
            >
              <Download size={13} />
              Get App
            </button>
          )}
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
          aria-label="Download SKYWINN App"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#01276B] text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/icons/icon-192.png"
                  alt="SKYWINN"
                  className="w-11 h-11 rounded-xl bg-white p-1 shrink-0"
                />
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-extrabold leading-tight">
                    Download SKYWINN App
                  </h2>
                  <p className="text-[11px] text-blue-200">
                    100% Free — No Play Store / App Store needed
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

            <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-700">
              {env.isInApp && (
                <div className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 space-y-2 text-amber-950">
                  <div className="font-extrabold flex items-center gap-1.5 text-xs">
                    <ExternalLink size={14} className="text-amber-700 shrink-0" />
                    Opened inside WhatsApp / In-App Browser
                  </div>
                  <p className="text-[11px] leading-relaxed">
                    Tap the <strong>⋮ / ⋯ menu</strong> at the top corner and choose{' '}
                    <strong>{env.isIos ? 'Open in Safari' : 'Open in Chrome'}</strong> so downloads
                    and app install work properly.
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

              {/* Option A: Real Android APK Download */}
              {focusPlatform !== 'ios' && (
                <div className="border-2 border-emerald-200 rounded-xl p-3.5 space-y-2.5 bg-emerald-50/50">
                  <div className="font-extrabold text-emerald-900 text-xs flex items-center gap-1.5">
                    <Smartphone size={14} />
                    Android App (SKYWINN.apk — Free Direct Download)
                  </div>
                  <p className="text-[11px] text-slate-700 leading-snug">
                    Real Android app that connects live to your website — every website update
                    shows up inside the app automatically!
                  </p>
                  <a
                    href={ANDROID_APK_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs inline-flex items-center justify-center gap-2 shadow-sm"
                  >
                    <Download size={15} />
                    Download Android App (SKYWINN.apk)
                  </a>
                  <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-600">
                    <li>Tap <strong>Download Android App (SKYWINN.apk)</strong> above.</li>
                    <li>Open the downloaded file &amp; allow &ldquo;Install unknown apps&rdquo; once if prompted.</li>
                    <li>Tap <strong>Install</strong> → open <strong>SKYWINN</strong> from your home screen.</li>
                  </ol>
                  {deferredPrompt && (
                    <button
                      type="button"
                      onClick={triggerNativeInstall}
                      className="w-full py-2 rounded-lg bg-[#01276B] hover:bg-[#021e54] text-white font-bold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download size={13} />
                      Or Quick Install via Browser (No APK)
                    </button>
                  )}
                  {!deferredPrompt && (
                    <div className="text-[10.5px] text-slate-500 flex items-center gap-1 flex-wrap">
                      Browser alternative:
                      <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-slate-200 font-bold text-slate-800">
                        <MoreVertical size={10} /> 3 dots
                      </span>
                      → <strong>Install app</strong>
                    </div>
                  )}
                </div>
              )}

              {/* Option B: iPhone / iPad Free Direct App Link & Safari Install */}
              {focusPlatform !== 'android' && (
                <div className="border-2 border-blue-200 rounded-xl p-3.5 space-y-2.5 bg-blue-50/50">
                  <div className="font-extrabold text-[#01276B] text-xs flex items-center gap-1.5">
                    <Smartphone size={14} />
                    iPhone / iPad App (iOS — Direct Free App Link)
                  </div>
                  <p className="text-[11px] text-slate-700 leading-snug">
                    Tap the button below to open or share the <strong>SKYWINN iPhone App</strong>{' '}
                    link in <strong>Safari</strong>, then choose <strong>Add to Home Screen</strong>{' '}
                    for a free, permanent full-screen app that auto-updates with every website change.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <a
                      href={typeof window !== 'undefined' ? window.location.origin : 'https://shuttering-cyan.vercel.app'}
                      className="flex-1 py-2.5 px-3 rounded-lg bg-[#01276B] hover:bg-[#021e54] text-white font-extrabold text-xs inline-flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <Download size={14} />
                      Open iPhone App Link
                    </a>
                    <button
                      type="button"
                      onClick={async () => {
                        const url = typeof window !== 'undefined'
                          ? `${window.location.origin}/login`
                          : 'https://shuttering-cyan.vercel.app/login';
                        if (typeof navigator !== 'undefined' && navigator.share) {
                          try {
                            await navigator.share({
                              title: 'SKYWINN App',
                              text: 'Open in Safari and tap Add to Home Screen to install SKYWINN App.',
                              url,
                            });
                            return;
                          } catch {
                            // user cancelled or share unavailable; fall back to copy
                          }
                        }
                        await handleCopyUrl();
                      }}
                      className="py-2.5 px-3 rounded-lg bg-white hover:bg-blue-100 text-[#01276B] border border-blue-300 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copied ? <Check size={13} /> : <Share size={13} />}
                      {copied ? 'Link Copied!' : 'Share / Copy Link'}
                    </button>
                  </div>
                  <ol className="list-decimal list-inside space-y-1 text-[11px] leading-snug text-slate-700 pt-1">
                    <li>
                      Open this link in <strong>Safari</strong> on iPhone / iPad.
                    </li>
                    <li>
                      Tap{' '}
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-blue-100 font-bold text-[#01276B]">
                        <Share size={11} /> Share
                      </span>{' '}
                      at the bottom bar.
                    </li>
                    <li>
                      Tap{' '}
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-200 font-bold text-slate-900">
                        <PlusSquare size={11} /> Add to Home Screen
                      </span>{' '}
                      → <strong>Add</strong>.
                    </li>
                  </ol>
                </div>
              )}

              {focusPlatform !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFocusPlatform('all')}
                  className="w-full py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[#01276B] font-bold text-[11px] cursor-pointer"
                >
                  Show Both Android &amp; iPhone Options
                </button>
              )}

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-full py-2 rounded-lg bg-[#01276B] hover:bg-[#021e54] text-white font-bold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
