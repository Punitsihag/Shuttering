import React, { useState } from 'react';
import { Calendar, ChevronDown, ChevronRight, RotateCcw } from 'lucide-react';
import {
  formatActivePeriodSubtitle,
  getCurrentFinancialYear,
  getFinancialYearRange,
} from '../../utils/financialYear';

export default function FinancialYearDateBar({
  fy = 'ALL',
  fromDate = '',
  toDate = '',
  fyOptions = [],
  counts = null,
  onSelectFy,
  onFromDateChange,
  onToDateChange,
  onReset,
  compact = false,
  defaultExpanded = true,
  className = '',
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const currentFy = getCurrentFinancialYear();
  const activeSubtitle = formatActivePeriodSubtitle({ fy, fromDate, toDate });
  const isFiltered = fy !== 'ALL' || Boolean(fromDate) || Boolean(toDate);

  const handleFyClick = (nextFy) => {
    if (nextFy === 'ALL') {
      onSelectFy?.('ALL', '', '');
    } else {
      const bounds = getFinancialYearRange(nextFy);
      onSelectFy?.(nextFy, bounds.from, bounds.to);
    }
  };

  return (
    <div
      className={`bg-white border border-slate-200 rounded-lg ${
        compact ? 'px-3 py-2' : 'px-3.5 py-2.5'
      } flex flex-wrap items-center justify-between gap-2.5 shadow-xs ${className}`}
    >
      {/* Left: Financial Year Tabs (1 Apr – 31 Mar) */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          title={expanded ? 'Hide year & date tabs' : 'Show year & date tabs'}
          className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-[#0d2c54] hover:text-[#1261d4] mr-1 cursor-pointer"
        >
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <Calendar size={13} className="text-[#1261d4]" />
          <span>Year Plan (1 Apr–31 Mar)</span>
        </button>

        {!expanded && (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[#0b2c59] text-[11px] font-bold">
            {activeSubtitle}
          </span>
        )}

        {expanded && (
          <>
            <button
              type="button"
              onClick={() => handleFyClick('ALL')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors inline-flex items-center gap-1 cursor-pointer ${
                fy === 'ALL' && !fromDate && !toDate
                  ? 'bg-[#0b2c59] text-white border-[#0b2c59]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>All Years</span>
              {counts && counts.ALL != null && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-extrabold ${
                    fy === 'ALL' && !fromDate && !toDate
                      ? 'bg-white/25 text-white'
                      : 'bg-slate-200/80 text-slate-700'
                  }`}
                >
                  {counts.ALL}
                </span>
              )}
            </button>

            {fyOptions.map((opt) => {
              const isActive = fy === opt;
              const isCurrent = opt === currentFy;
              const info = getFinancialYearRange(opt);
              const countVal = counts ? counts[opt] ?? 0 : null;
              return (
                <button
                  key={opt}
                  type="button"
                  title={`${info.label}: ${info.displayRange}`}
                  onClick={() => handleFyClick(opt)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors inline-flex items-center gap-1 cursor-pointer ${
                    isActive
                      ? 'bg-[#1261d4] text-white border-[#1261d4] shadow-xs'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-blue-50 hover:border-blue-300'
                  }`}
                >
                  {isCurrent && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-300' : 'bg-emerald-500'}`}
                      title="Current Financial Year"
                    />
                  )}
                  <span>{info.label}</span>
                  {countVal != null && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-extrabold ${
                        isActive ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {countVal}
                    </span>
                  )}
                </button>
              );
            })}
          </>
        )}
      </div>

      {/* Right: Custom Date Range Pickers + Active Period Pill */}
      {expanded && (
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <label className="inline-flex items-center gap-1 font-semibold text-slate-600">
            <span>From</span>
            <input
              type="date"
              aria-label="From Date"
              value={fromDate}
              onChange={(e) => onFromDateChange?.(e.target.value)}
              className="px-2 py-1 border border-slate-300 rounded text-[11px] font-semibold text-[#0d2c54] bg-white focus:outline-none focus:border-[#1261d4]"
            />
          </label>
          <label className="inline-flex items-center gap-1 font-semibold text-slate-600">
            <span>To</span>
            <input
              type="date"
              aria-label="To Date"
              value={toDate}
              onChange={(e) => onToDateChange?.(e.target.value)}
              className="px-2 py-1 border border-slate-300 rounded text-[11px] font-semibold text-[#0d2c54] bg-white focus:outline-none focus:border-[#1261d4]"
            />
          </label>
          <span className="hidden xl:inline-flex items-center px-2 py-1 rounded bg-blue-50 border border-blue-200 text-[#0b2c59] font-bold">
            {activeSubtitle}
          </span>
          {isFiltered && (
            <button
              type="button"
              onClick={() => (onReset ? onReset() : onSelectFy?.('ALL', '', ''))}
              title="Clear year & date filters"
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold cursor-pointer"
            >
              <RotateCcw size={11} /> Reset
            </button>
          )}
        </div>
      )}
    </div>
  );
}
