import React, { useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, Loader2, Search } from 'lucide-react';
import { GST_PORTAL_URL, decodeGstin, fetchGstinDetails } from '../../utils/gstinHelper';

/**
 * Reusable GSTIN input with:
 * - Instant offline PAN/State decode + official Mod-36 checksum validation
 * - Automatic lookup on 15 chars + manual "Fetch" button
 * - Clear red warning notification if wrong / invalid / not found / cancelled
 * - Direct link to verify on https://services.gst.gov.in/services/searchtp
 * - Never blocks manual editing or saving custom/unregistered GSTINs
 */
export default function GstinLookupInput({
  value = '',
  onChange,
  onResolved,
  required = false,
  placeholder = 'e.g. 03AABCA1234C1Z5',
  buttonLabel = 'Fetch',
  compact = false,
  inputClassName = '',
}) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null); // { tone: 'error'|'ok'|'warn', text: string }
  const lastFetchedRef = useRef('');

  const runLookup = async (rawVal) => {
    const clean = String(rawVal || '').trim().toUpperCase().replace(/\s+/g, '');
    if (clean.length < 2) return;
    lastFetchedRef.current = clean;
    setLoading(true);
    setStatus(null);
    try {
      const res = await fetchGstinDetails(clean);
      onResolved?.(res, decodeGstin(clean));
      if (res.wrongGstin) {
        setStatus({ tone: 'error', text: res.message || 'Wrong GSTIN. Please verify on the GST portal or edit manually.' });
      } else if (res.found) {
        setStatus({ tone: 'ok', text: res.message || 'GSTIN details auto-filled. All fields remain editable.' });
      } else {
        setStatus({ tone: 'warn', text: res.message || 'PAN & State auto-filled. You can edit address manually.' });
      }
    } catch (err) {
      const d = decodeGstin(clean);
      setStatus({
        tone: d.wrongGstin ? 'error' : 'warn',
        text: d.wrongGstin ? d.validationError : (err.message || 'Could not fetch GSTIN details. You can still edit manually.'),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (raw) => {
    const clean = raw.toUpperCase().replace(/\s+/g, '').slice(0, 15);
    const decoded = decodeGstin(clean);
    onChange?.(clean, decoded);

    if (clean.length < 15) {
      lastFetchedRef.current = '';
      setStatus(null);
    } else if (lastFetchedRef.current !== clean) {
      if (decoded.wrongGstin) {
        setStatus({ tone: 'error', text: decoded.validationError });
      }
      runLookup(clean);
    }
  };

  const toneClasses = status?.tone === 'error'
    ? 'bg-red-50 text-red-800 border-red-300'
    : status?.tone === 'ok'
    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
    : 'bg-amber-50 text-amber-800 border-amber-200';

  const pad = compact ? 'px-2 py-1 text-xs' : 'px-3 py-2 text-sm';

  return (
    <div>
      <div className="flex gap-1.5">
        <input
          type="text"
          required={required}
          placeholder={placeholder}
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          className={`flex-1 min-w-0 border rounded-[4px] bg-white font-mono uppercase focus:outline-none focus:border-[#1261d4] ${
            status?.tone === 'error' ? 'border-red-400 bg-red-50/30' : 'border-slate-300'
          } ${pad} ${inputClassName}`}
        />
        <button
          type="button"
          disabled={loading || String(value || '').trim().length < 2}
          onClick={() => runLookup(value)}
          title="Verify & auto-fill details from GSTIN"
          className={`${compact ? 'px-2 py-1 text-[10px]' : 'px-2.5 py-2 text-xs'} rounded-[4px] bg-[#0b2c59] hover:bg-[#1261d4] disabled:opacity-50 text-white font-bold inline-flex items-center gap-1 cursor-pointer shrink-0`}
        >
          {loading ? <Loader2 size={compact ? 11 : 13} className="animate-spin" /> : <Search size={compact ? 11 : 13} />}
          {buttonLabel}
        </button>
      </div>

      {status && (
        <div className={`mt-1.5 px-2.5 py-1.5 rounded border text-[11px] font-medium flex flex-wrap items-start gap-1.5 ${toneClasses}`}>
          {status.tone === 'error' ? (
            <AlertTriangle size={13} className="shrink-0 mt-0.5 text-red-600" />
          ) : status.tone === 'ok' ? (
            <CheckCircle2 size={13} className="shrink-0 mt-0.5 text-emerald-600" />
          ) : null}
          <span className="flex-1 min-w-0">{status.text}</span>
          <a
            href={GST_PORTAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 font-bold underline whitespace-nowrap hover:opacity-80"
          >
            GST Portal <ExternalLink size={10} />
          </a>
        </div>
      )}
    </div>
  );
}
