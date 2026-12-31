import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Phone, Truck, User } from 'lucide-react';
import { filterDrivers, findExactDriver, normalizeVehicleKey } from '../../utils/driverDirectory';

export default function VehicleNoAutocomplete({
  value = '',
  onChange,
  drivers = [],
  onSelectDriver,
  onExactMatch,
  placeholder = 'Vehicle No. (e.g. CH01AB1234)',
  className = '',
  required = false,
  disabled = false,
}) {
  const wrapRef = useRef(null);
  const inputRef = useRef(null);
  const lastExactKeyRef = useRef('');
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  const suggestions = useMemo(() => filterDrivers(drivers, value), [drivers, value]);
  const exactMatch = useMemo(() => findExactDriver(drivers, value), [drivers, value]);

  useEffect(() => {
    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const applySelected = (driver) => {
    if (!driver) return;
    lastExactKeyRef.current = driver.vehicleKey || normalizeVehicleKey(driver.vehicleNo);
    onChange?.(driver.vehicleNo);
    onSelectDriver?.(driver);
    setOpen(false);
    setActiveIdx(0);
  };

  const handleInputChange = (e) => {
    const nextVal = e.target.value.toUpperCase();
    onChange?.(nextVal);
    setOpen(true);
    setActiveIdx(0);

    const match = findExactDriver(drivers, nextVal);
    if (match) {
      const mKey = match.vehicleKey || normalizeVehicleKey(match.vehicleNo);
      if (mKey && mKey !== lastExactKeyRef.current) {
        lastExactKeyRef.current = mKey;
        onExactMatch?.(match);
      }
    } else {
      lastExactKeyRef.current = '';
    }
  };

  const handleKeyDown = (e) => {
    if (!open && e.key === 'ArrowDown' && suggestions.length > 0) {
      setOpen(true);
      return;
    }
    if (!open || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => Math.min(suggestions.length - 1, prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) => Math.max(0, prev - 1));
    } else if (e.key === 'Enter') {
      const target = suggestions[activeIdx];
      if (target) {
        e.preventDefault();
        applySelected(target);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <div ref={wrapRef} className="relative w-full">
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={handleInputChange}
          onFocus={() => {
            if (drivers.length > 0) setOpen(true);
            setActiveIdx(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          autoComplete="off"
          className={`${className} ${exactMatch ? 'pr-7' : ''}`}
        />
        {exactMatch && (
          <span
            title={`Saved driver: ${exactMatch.driverName || '—'}${exactMatch.driverMobile ? ` (${exactMatch.driverMobile})` : ''}`}
            className="absolute right-2 text-emerald-600 pointer-events-none"
          >
            <Check size={14} />
          </span>
        )}
      </div>

      {open && suggestions.length > 0 && (
        <div className="absolute left-0 right-0 top-full mt-1 z-[95] bg-white border border-slate-300 rounded-lg shadow-xl max-h-60 overflow-y-auto min-w-[260px]">
          <div className="sticky top-0 bg-slate-50 border-b border-slate-200 px-2.5 py-1 flex items-center justify-between text-[10px] font-bold text-slate-500 uppercase tracking-wide">
            <span className="flex items-center gap-1">
              <Truck size={11} />
              {String(value || '').trim()
                ? `${suggestions.length} match${suggestions.length === 1 ? '' : 'es'} for "${String(value).trim()}"`
                : `Saved vehicles (${suggestions.length})`}
            </span>
            <span className="text-[9.5px] font-semibold normal-case text-slate-400">Click to auto-fill</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {suggestions.map((d, idx) => {
              const isActive = idx === activeIdx;
              const isExact = exactMatch && d.vehicleKey === exactMatch.vehicleKey;
              return (
                <li key={d.vehicleKey || d.vehicleNo}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => applySelected(d)}
                    className={`w-full px-2.5 py-2 text-left flex flex-col gap-0.5 cursor-pointer transition-colors ${
                      isExact
                        ? 'bg-emerald-50 text-emerald-950'
                        : isActive
                        ? 'bg-blue-50 text-[#0d2c54]'
                        : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-xs tracking-wide">{d.vehicleNo}</span>
                      {isExact && (
                        <span className="text-[9.5px] font-bold uppercase text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">
                          Selected
                        </span>
                      )}
                    </div>
                    {(d.driverName || d.driverMobile) ? (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600">
                        {d.driverName && (
                          <span className="flex items-center gap-1 truncate max-w-[160px]">
                            <User size={10} className="text-slate-400 shrink-0" />
                            {d.driverName}
                          </span>
                        )}
                        {d.driverMobile && (
                          <span className="flex items-center gap-1 tabular-nums text-slate-500">
                            <Phone size={10} className="text-slate-400 shrink-0" />
                            {d.driverMobile}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-[10.5px] text-slate-400 italic">No driver details saved yet</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
