import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Plus, Search, X } from 'lucide-react';

export default function SearchableItemSelect({
  items = [],
  value = '',
  onChange,
  placeholder = 'Search & choose item...',
  getExtraMeta, // optional (item) => string e.g. " | Site Pending: 5"
  showAddNew = false,
  onAddNew,
  required = false,
  className = '',
  inputClassName = '',
}) {
  const wrapRef = useRef(null);
  const inputRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  const selectedItem = useMemo(
    () => (items || []).find((i) => String(i.id) === String(value)) || null,
    [items, value]
  );

  const filtered = useMemo(() => {
    const raw = query.trim().toLowerCase();
    if (!raw) return items || [];
    const tokens = raw.split(/\s+/).filter(Boolean);
    return (items || []).filter((i) => {
      const hay = `${i.itemName || ''} ${i.category || ''} ${i.size || ''} ${i.itemCode || ''}`.toLowerCase();
      return tokens.every((tk) => hay.includes(tk));
    });
  }, [items, query]);

  useEffect(() => {
    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const handleSelect = (itemId) => {
    onChange?.(String(itemId));
    setOpen(false);
    setQuery('');
    setActiveIdx(0);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange?.('');
    setQuery('');
    setOpen(true);
    setActiveIdx(0);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleKeyDown = (e) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setOpen(true);
      return;
    }
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => Math.min(filtered.length - 1, prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) => Math.max(0, prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filtered[activeIdx];
      if (target) handleSelect(target.id);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      setQuery('');
    }
  };

  const displayValue = open
    ? query
    : selectedItem
    ? `${String(selectedItem.itemName || '').toUpperCase()} (Avail: ${selectedItem.availableQty ?? 0}${getExtraMeta ? getExtraMeta(selectedItem) : ''})`
    : '';

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      {required && (
        <input
          type="text"
          tabIndex={-1}
          required
          value={value || ''}
          onChange={() => {}}
          aria-hidden="true"
          className="sr-only"
        />
      )}
      <div className="relative flex items-center">
        <Search size={14} className="absolute left-2.5 text-slate-400 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={displayValue}
          placeholder={open && selectedItem ? `Selected: ${String(selectedItem.itemName || '').toUpperCase()} — type to search...` : placeholder}
          onFocus={() => {
            setOpen(true);
            setActiveIdx(0);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActiveIdx(0);
          }}
          onKeyDown={handleKeyDown}
          autoComplete="off"
          className={`w-full pl-8 pr-12 py-2 border border-slate-300 rounded-[4px] text-sm bg-white focus:outline-none focus:border-[#1261d4] ${inputClassName}`}
        />
        <div className="absolute right-1.5 flex items-center gap-0.5">
          {(value || query) && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear selected item"
              className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (open) {
                setOpen(false);
                setQuery('');
              } else {
                setOpen(true);
                inputRef.current?.focus();
              }
            }}
            aria-label="Toggle item list"
            className="p-1 text-slate-500 hover:text-slate-800 rounded cursor-pointer"
          >
            <ChevronDown size={14} className={open ? 'rotate-180 transition-transform' : 'transition-transform'} />
          </button>
        </div>
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1 z-[90] bg-white border border-slate-300 rounded-lg shadow-xl max-h-64 overflow-y-auto">
          <div className="sticky top-0 bg-slate-50 border-b border-slate-200 px-3 py-1.5 flex items-center justify-between text-[10.5px] font-semibold text-slate-500">
            <span>
              {query.trim()
                ? `${filtered.length} matching item${filtered.length === 1 ? '' : 's'} for "${query.trim()}"`
                : `${filtered.length} item${filtered.length === 1 ? '' : 's'} — type e.g. 24 to filter`}
            </span>
          </div>

          {showAddNew && onAddNew && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setOpen(false);
                setQuery('');
                onAddNew();
              }}
              className="w-full px-3 py-2 text-left text-xs font-bold text-[#1261d4] hover:bg-blue-50 border-b border-slate-100 flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={13} /> Add New Item
            </button>
          )}

          {filtered.length === 0 ? (
            <div className="px-3 py-5 text-center text-xs text-slate-400">
              No items found matching &ldquo;{query.trim()}&rdquo;
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {filtered.map((item, idx) => {
                const isSelected = String(item.id) === String(value);
                const isActive = idx === activeIdx;
                const extra = getExtraMeta ? getExtraMeta(item) : '';
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => handleSelect(item.id)}
                      className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-blue-100 text-[#0d2c54] font-bold'
                          : isActive
                          ? 'bg-blue-50 text-[#0d2c54]'
                          : 'hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <span className="truncate font-semibold uppercase">{String(item.itemName || '').toUpperCase()}</span>
                      <span className="text-[10.5px] text-slate-500 whitespace-nowrap tabular-nums">
                        Avail: <b className="text-[#0d2c54]">{item.availableQty ?? 0}</b>
                        {extra}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
