/**
 * Cross-browser, pop-up-free PDF printing and safe Blob download helpers.
 * Works reliably across Chrome, Edge, Firefox, Brave, Safari, and slower PCs/antivirus scanners.
 */

let cachedExcelJsPromise = null;

/**
 * Loads and caches the ExcelJS module so repeated exports are instant
 * and don't break browser user-gesture download rules.
 */
export function loadExcelJs() {
  if (!cachedExcelJsPromise) {
    cachedExcelJsPromise = import('exceljs').then((mod) => mod.default || mod);
  }
  return cachedExcelJsPromise;
}

/**
 * Safely triggers a file download from a Blob or ArrayBuffer.
 * Keeps the object URL alive for 60 seconds so slow PCs or antivirus scanners
 * finish reading the file before revocation.
 */
export function downloadBlobSafely(data, filename, mimeType) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mimeType });
  const resolvedMime = mimeType || blob.type || 'application/octet-stream';

  // Native Android APK WebView bridge (blob: links are ignored by Android WebView otherwise)
  if (
    typeof window !== 'undefined' &&
    window.AndroidDownload &&
    typeof window.AndroidDownload.saveBase64File === 'function'
  ) {
    const reader = new FileReader();
    reader.onloadend = () => {
      try {
        window.AndroidDownload.saveBase64File(String(reader.result || ''), filename, resolvedMime);
      } catch {
        fallbackAnchorDownload(blob, filename);
      }
    };
    reader.readAsDataURL(blob);
    return;
  }

  // Legacy IE / Edge HTML fallback
  if (typeof window !== 'undefined' && window.navigator && typeof window.navigator.msSaveOrOpenBlob === 'function') {
    window.navigator.msSaveOrOpenBlob(blob, filename);
    return;
  }

  fallbackAnchorDownload(blob, filename);
}

function fallbackAnchorDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = url;
  a.download = filename;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  try {
    a.click();
  } catch {
    try {
      a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
    } catch {
      try {
        window.open(url, '_blank', 'noopener,noreferrer');
      } catch {
        // ignore
      }
    }
  }

  setTimeout(() => {
    try {
      a.remove();
    } catch {
      // ignore if already detached
    }
  }, 1500);

  // Keep Blob URL alive long enough for slow PCs, mobile browsers & antivirus scanning
  setTimeout(() => {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }, 120000);
}

/**
 * Prints an HTML document using Android PrintManager inside the SKYWINN APK,
 * or a hidden iframe in browsers so pop-up blockers can NEVER block PDF generation.
 * Falls back to window.open if iframe printing is unavailable (e.g. non-browser test mock).
 */
export function printHtmlCrossBrowser(html, fallbackTitle = 'Document') {
  // Native Android APK WebView print/Save-as-PDF bridge
  if (
    typeof window !== 'undefined' &&
    window.AndroidDownload &&
    typeof window.AndroidDownload.printHtml === 'function'
  ) {
    try {
      return Boolean(window.AndroidDownload.printHtml(html, fallbackTitle));
    } catch {
      // fall through to iframe/popup
    }
  }

  // Check if full iframe DOM APIs are available
  const canUseIframe =
    typeof document !== 'undefined' &&
    document.body &&
    typeof document.createElement === 'function' &&
    typeof document.body.appendChild === 'function';

  if (canUseIframe) {
    try {
      const iframe = document.createElement('iframe');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.title = fallbackTitle;
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.opacity = '0';
      iframe.style.pointerEvents = 'none';
      document.body.appendChild(iframe);

      const frameWin = iframe.contentWindow;
      const frameDoc = iframe.contentDocument || frameWin?.document;
      if (frameWin && frameDoc && typeof frameDoc.open === 'function' && typeof frameDoc.write === 'function') {
        let printed = false;
        const cleanup = () => {
          setTimeout(() => {
            try {
              iframe.remove();
            } catch {
              // ignore
            }
          }, 1500);
        };

        const runPrint = () => {
          if (printed) return;
          printed = true;
          try {
            if (typeof frameWin.addEventListener === 'function') {
              frameWin.addEventListener('afterprint', cleanup, { once: true });
            }
            frameWin.focus();
            frameWin.print();
          } catch {
            // If iframe print fails unexpectedly, try popup fallback
            openPrintPopupFallback(html);
          } finally {
            // Safety cleanup in case browser doesn't fire afterprint
            setTimeout(() => {
              try {
                iframe.remove();
              } catch {
                // ignore
              }
            }, 60000);
          }
        };

        frameDoc.open();
        frameDoc.write(html);
        frameDoc.close();

        // Wait for images (e.g. logo/signature) to settle, capped at 1200ms so slow/missing images never stall print
        const imgs = Array.from(frameDoc.images || []);
        const pendingImgs = imgs.filter((img) => !img.complete);
        if (pendingImgs.length === 0) {
          setTimeout(runPrint, 200);
        } else {
          let remaining = pendingImgs.length;
          const onSettle = () => {
            remaining -= 1;
            if (remaining <= 0) setTimeout(runPrint, 120);
          };
          pendingImgs.forEach((img) => {
            img.addEventListener('load', onSettle, { once: true });
            img.addEventListener('error', onSettle, { once: true });
          });
          setTimeout(runPrint, 1200);
        }
        return true;
      }

      // Clean up unusable iframe and fall through to popup fallback
      try {
        iframe.remove();
      } catch {
        // ignore
      }
    } catch {
      // fall through to popup fallback
    }
  }

  return openPrintPopupFallback(html);
}

function openPrintPopupFallback(html) {
  const win = typeof window !== 'undefined' && typeof window.open === 'function'
    ? window.open('', '_blank', 'width=1024,height=780')
    : null;
  if (!win) {
    if (typeof alert === 'function') {
      alert('Could not open print preview. Please allow pop-ups or check browser download settings and try again.');
    }
    return false;
  }
  const autoPrintScript = `<script>
    (function(){
      var done = false;
      function go(){ if (done) return; done = true; try { window.focus(); window.print(); } catch(e){} }
      if (document.readyState === 'complete') { setTimeout(go, 250); }
      else { window.addEventListener('load', function(){ setTimeout(go, 250); }); }
      setTimeout(go, 1500);
    })();
  </script>`;
  const payload = html.includes('</body>')
    ? html.replace('</body>', `${autoPrintScript}</body>`)
    : `${html}${autoPrintScript}`;
  win.document.write(payload);
  win.document.close();
  return true;
}
