import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, ChevronDown, Check } from 'lucide-react';
import { WORLD_CURRENCIES } from '../utils/currencies';

function scoreCurrencyMatch(curr, query) {
  if (!query) return 0;
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const code = curr.code.toLowerCase();
  const name = curr.name.toLowerCase();
  const symbol = (curr.symbol || '').toLowerCase();

  if (code === q) return 1;
  if (code.startsWith(q)) return 2;
  if (name.startsWith(q)) return 3;
  if (name.split(/\s+/).some((w) => w.startsWith(q))) return 4;
  if (code.includes(q) || name.includes(q) || symbol.includes(q)) return 5;

  // Subsequence fuzzy match (e.g. "udr" -> "UAE Dirham")
  const haystack = `${code} ${name}`;
  let qi = 0;
  for (let i = 0; i < haystack.length && qi < q.length; i++) {
    if (haystack[i] === q[qi]) qi++;
  }
  return qi === q.length ? 6 : 99;
}

export default function CurrencySearchSelect({ value, onChange, currencies = WORLD_CURRENCIES }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  const selectedCurrency = useMemo(
    () => currencies.find((c) => c.code === value) || currencies[0],
    [currencies, value]
  );

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setQuery('');
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const rankedCurrencies = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return currencies;
    return currencies
      .map((c) => ({ curr: c, score: scoreCurrencyMatch(c, trimmed) }))
      .filter((item) => item.score < 99)
      .sort((a, b) => a.score - b.score || a.curr.code.localeCompare(b.curr.code))
      .map((item) => item.curr);
  }, [currencies, query]);

  const handleSelect = (code) => {
    onChange(code);
    setOpen(false);
    setQuery('');
  };

  const handleInputKeyDown = (e) => {
    if (e.key === 'Enter' && open && rankedCurrencies.length > 0) {
      e.preventDefault();
      handleSelect(rankedCurrencies[0].code);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <div
        onClick={() => {
          if (inputRef.current?.disabled) return;
          setOpen(true);
          setTimeout(() => inputRef.current?.focus(), 0);
        }}
        className="w-full flex items-center px-3 py-2 rounded-xl border border-slate-200 bg-white focus-within:ring-2 focus-within:ring-[#FACC15] cursor-text"
      >
        <Search className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={open ? query : `${selectedCurrency.code} (${selectedCurrency.symbol}) - ${selectedCurrency.name}`}
          onFocus={() => {
            if (!inputRef.current?.disabled) setOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleInputKeyDown}
          placeholder="Search currency (e.g. INR, USD, Euro)..."
          className="w-full text-sm font-bold text-slate-800 bg-transparent focus:outline-none placeholder:font-normal placeholder:text-slate-400 disabled:cursor-not-allowed"
        />
        <ChevronDown
          onClick={(e) => {
            e.stopPropagation();
            if (inputRef.current?.disabled) return;
            setOpen((prev) => !prev);
          }}
          className={`w-4 h-4 text-slate-400 ml-1 shrink-0 cursor-pointer transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </div>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white rounded-2xl border border-[#EEE9DF] shadow-xl z-50 max-h-56 overflow-y-auto py-1">
          {rankedCurrencies.length === 0 ? (
            <div className="px-3.5 py-2.5 text-xs text-slate-400 text-center">
              No matching currency found
            </div>
          ) : (
            rankedCurrencies.map((curr, idx) => {
              const isSelected = curr.code === value;
              const isTopMatch = query.trim().length > 0 && idx === 0;
              return (
                <button
                  key={curr.code}
                  type="button"
                  onClick={() => handleSelect(curr.code)}
                  className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#FEF9C3] text-[#854D0E] font-bold'
                      : isTopMatch
                      ? 'bg-amber-50/70 text-slate-900 font-semibold'
                      : 'text-slate-700 hover:bg-slate-50 font-medium'
                  }`}
                >
                  <span>
                    <strong className="font-bold">{curr.code}</strong> ({curr.symbol}) - {curr.name}
                  </span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-[#854D0E] shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
