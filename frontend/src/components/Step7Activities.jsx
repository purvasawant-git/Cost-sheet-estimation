import React, { useState, useEffect, useRef } from 'react';
import { 
  ArrowRight, 
  ArrowLeft, 
  Plus, 
  Trash2, 
  Compass, 
  Calculator, 
  ChevronDown,
  MapPin,
  UserCheck,
  Package,
  AlertCircle,
  FolderOpen,
  Receipt,
  HeartHandshake,
  Tag
} from 'lucide-react';
import { getCurrencySymbol } from '../utils/currencies';

// Quick suggestions for adding items uniformly
export const EXPENSE_SUGGESTIONS = [
  { id: 'activity', label: 'Activity', icon: Compass },
  { id: 'sightseeing', label: 'Sightseeing', icon: MapPin },
  { id: 'guide', label: 'Guide', icon: UserCheck },
  { id: 'supplies', label: 'Supplies', icon: Package },
  { id: 'incidental', label: 'Incidental Expenses', icon: AlertCircle },
  { id: 'miscellaneous', label: 'Miscellaneous', icon: Receipt },
  { id: 'docket', label: 'Docket', icon: FolderOpen },
  { id: 'tips', label: 'Tips', icon: HeartHandshake },
  { id: 'other', label: 'Other Expense', icon: Tag }
];

export default function Step7Activities({ trip, onSave, onNext, onPrev }) {
  const currency = trip?.basic_info?.currency || 'INR';
  const currencySymbol = getCurrencySymbol(currency);
  const exchangeRate = parseFloat(trip?.basic_info?.exchange_rate) || 1.0;
  const [costCurrencyMode, setCostCurrencyMode] = useState(currency);
  const activeSymbol = costCurrencyMode === 'INR' ? '₹' : currencySymbol;

  // Authoritative passenger count from Step 2 (Participants)
  const totalStudents = Number(trip?.participants?.girls_count || 0) + Number(trip?.participants?.boys_count || 0);
  const totalFaculty = Number(trip?.participants?.female_faculty_count || 0) + Number(trip?.participants?.male_faculty_count || 0);
  const totalStaff = Number(trip?.participants?.female_staff_count || trip?.participants?.tour_managers_count || 0) + 
                     Number(trip?.participants?.male_staff_count || trip?.participants?.local_guides_count || 0);
  const rosterPax = totalStudents + totalFaculty + totalStaff || 0;

  const [passengerCount, setPassengerCount] = useState(rosterPax > 0 ? rosterPax : 1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAddDropdownOpen, setIsAddDropdownOpen] = useState(false);
  const addDropdownRef = useRef(null);

  // Close Add dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (addDropdownRef.current && !addDropdownRef.current.contains(event.target)) {
        setIsAddDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Sync state if rosterPax updates
  useEffect(() => {
    if (rosterPax > 0) {
      setPassengerCount(rosterPax);
    }
  }, [rosterPax]);

  // Sync currency mode if trip currency changes
  useEffect(() => {
    if (currency) setCostCurrencyMode(currency);
  }, [currency]);

  const [activities, setActivities] = useState([]);

  // Create new item using suggestion label as initial default name, fully overridable
  const createDefaultItem = (suggestionLabel = 'Activity') => {
    const countForType = activities.filter(a => a.name && a.name.startsWith(suggestionLabel)).length + 1;
    const defaultName = `${suggestionLabel} #${countForType}`;

    return {
      name: defaultName,
      pricing_mode: 'lumpsum', // 'lumpsum' | 'per_person'
      rate: '', // Vacant placeholder 0.00
      pax_count: passengerCount,
    };
  };

  // Sync state from trip?.activities
  useEffect(() => {
    if (trip?.activities && trip.activities.length > 0) {
      const parsed = trip.activities.map((a, idx) => {
        let details = null;
        if (a.notes) {
          try {
            details = JSON.parse(a.notes);
          } catch (e) {}
        }

        const fallbackName = `Activity #${idx + 1}`;

        if (details && typeof details === 'object') {
          return {
            name: details.name || a.activity_name || fallbackName,
            pricing_mode: details.pricing_mode || (a.location?.toLowerCase().includes('per person') ? 'per_person' : 'lumpsum'),
            rate: details.rate !== undefined && details.rate !== null ? details.rate : (parseFloat(a.total_cost) || ''),
            pax_count: details.pax_count || passengerCount,
          };
        }

        return {
          name: a.activity_name || fallbackName,
          pricing_mode: a.location?.toLowerCase().includes('per person') ? 'per_person' : 'lumpsum',
          rate: parseFloat(a.total_cost) || '',
          pax_count: passengerCount,
        };
      });

      setActivities(parsed);
    }
  }, [trip]);

  // Management functions
  const addItem = (suggestionLabel = 'Activity') => {
    setActivities(prev => [...prev, createDefaultItem(suggestionLabel)]);
  };

  const removeItem = (index) => {
    setActivities(prev => prev.filter((_, i) => i !== index));
  };

  const updateItem = (index, field, val) => {
    setActivities(prev => {
      const copy = [...prev];
      if (!copy[index]) return prev;
      copy[index] = { ...copy[index], [field]: val };
      return copy;
    });
  };

  // Cost rate updater with currency conversion
  const updateItemRate = (index, rawVal) => {
    setActivities(prev => {
      const copy = [...prev];
      if (!copy[index]) return prev;
      const item = { ...copy[index] };

      if (costCurrencyMode === 'INR' && currency !== 'INR') {
        item._inr_rate = rawVal;
        const num = parseFloat(rawVal) || 0;
        item.rate = rawVal !== '' ? (num / exchangeRate).toFixed(4) : '';
      } else {
        item.rate = rawVal;
        item._inr_rate = rawVal !== '' ? (parseFloat(rawVal) * exchangeRate).toFixed(2) : '';
      }

      copy[index] = item;
      return copy;
    });
  };

  const getDisplayRate = (act) => {
    if (costCurrencyMode === 'INR' && currency !== 'INR') {
      if (act._inr_rate !== undefined) return act._inr_rate;
      const baseRate = parseFloat(act.rate) || 0;
      return baseRate > 0 ? (baseRate * exchangeRate).toFixed(2) : '';
    }
    return act.rate !== undefined && act.rate !== null && act.rate !== '' ? act.rate : '';
  };

  // Subtotal calculation in base currency
  const calculateItemSubtotal = (act) => {
    const rateNum = parseFloat(act.rate) || 0;
    if (act.pricing_mode === 'lumpsum') {
      return rateNum;
    }
    const pax = parseInt(act.pax_count !== undefined && act.pax_count !== '' ? act.pax_count : passengerCount) || 0;
    return rateNum * pax;
  };

  // Grand Total in base currency
  const grandTotalBase = activities.reduce((sum, a) => sum + calculateItemSubtotal(a), 0);

  const lumpsumCount = activities.filter(a => a.pricing_mode === 'lumpsum').length;
  const perPersonCount = activities.filter(a => a.pricing_mode === 'per_person').length;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const payload = activities.map((act, idx) => {
        const subtotal = calculateItemSubtotal(act);
        const pax = parseInt(act.pax_count !== undefined && act.pax_count !== '' ? act.pax_count : passengerCount) || 0;

        return {
          activity_name: act.name.trim() || `Activity #${idx + 1}`,
          location: act.pricing_mode === 'lumpsum' ? 'Lump Sum (Group)' : `Per Person (${pax} Pax)`,
          total_cost: subtotal,
          notes: JSON.stringify({
            name: act.name,
            pricing_mode: act.pricing_mode,
            rate: parseFloat(act.rate) || 0,
            pax_count: pax,
            total_cost: subtotal
          })
        };
      });

      if (onSave) await onSave(payload);
      if (onNext) onNext();
    } catch (err) {
      console.error("Save error:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-[#EEE9DF] p-5 md:p-6 shadow-xs space-y-4">
      
      {/* Header Pill & Top Controls: Currency Toggle & Add Dropdown */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-block px-4 py-1.5 rounded-full bg-[#FEF3C7] text-[#92400E] font-semibold text-xs tracking-wide uppercase">
            Step 6: Activities & Other Expenses
          </div>
        </div>

        {/* Currency Toggle & Dropdown of Add */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {currency !== 'INR' && (
            <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200 text-xs">
              <span className="text-[10px] font-bold text-slate-500 uppercase px-2">Cost In:</span>
              <button
                type="button"
                onClick={() => setCostCurrencyMode(currency)}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
                  costCurrencyMode === currency
                    ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {currency} ({currencySymbol})
              </button>
              <button
                type="button"
                onClick={() => setCostCurrencyMode('INR')}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
                  costCurrencyMode === 'INR'
                    ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                INR (₹)
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onPrev}
            className="px-5 py-2 rounded-xl bg-[#FEF9EE] hover:bg-[#FDF3DE] text-slate-700 font-bold text-xs border border-[#F2E8D5] transition-all cursor-pointer"
          >
            Back
          </button>
          
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-slate-900 font-bold text-xs shadow-2xs transition-all cursor-pointer"
          >
            {isSubmitting ? 'Saving...' : 'Save & proceed'}
          </button>

          {/* Dropdown of Add: Activity / Sightseeing / Guide / Supplies / Incidental / Misc / Docket / Tips / Other */}
          <div className="relative" ref={addDropdownRef}>
            <button
              type="button"
              onClick={() => setIsAddDropdownOpen(prev => !prev)}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-2xl bg-[#FACC15] hover:bg-[#EAB308] text-[#854D0E] font-bold text-xs shadow-2xs transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
              <ChevronDown className={`w-3.5 h-3.5 ml-0.5 transition-transform ${isAddDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {isAddDropdownOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-100 py-1.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                  Select Item to Add
                </div>
                {EXPENSE_SUGGESTIONS.map(cat => {
                  const Icon = cat.icon;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        addItem(cat.label);
                        setIsAddDropdownOpen(false);
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-amber-50 hover:text-amber-900 flex items-center space-x-2.5 transition-colors cursor-pointer"
                    >
                      <Icon className="w-3.5 h-3.5 text-slate-400" />
                      <span className="flex-1">{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Expense Items List */}
      <div className="space-y-4">
        {activities.length === 0 ? (
          <div className="text-center py-5 px-4 border border-dashed border-slate-200 rounded-2xl bg-white/60 text-slate-400 text-xs font-medium flex items-center justify-center space-x-2">
            <Compass className="w-4 h-4 text-slate-400 shrink-0" />
            <span>No items added yet. Click <strong className="text-slate-600">+ Add</strong> above to add an activity or expense.</span>
          </div>
        ) : (
          activities.map((act, idx) => {
            const subtotalBase = calculateItemSubtotal(act);
            const isLumpSum = act.pricing_mode === 'lumpsum';
            const paxForThis = parseInt(act.pax_count !== undefined && act.pax_count !== '' ? act.pax_count : passengerCount) || 0;
            const rateVal = parseFloat(act.rate) || 0;

            const displaySubtotal = costCurrencyMode === 'INR' && currency !== 'INR'
              ? subtotalBase * exchangeRate
              : subtotalBase;

            return (
              <div key={idx} className="bg-white rounded-3xl border border-slate-200/90 p-6 space-y-4 shadow-2xs relative">
                
                {/* Top Row: Index, Overridable Name Input (Matching Accommodation Tab style), and Delete */}
                <div className="flex items-center justify-between pb-2 gap-3">
                  <div className="flex items-center space-x-3 flex-1 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-amber-100 text-[#854D0E] font-bold text-xs flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>

                    {/* Overridable Name Input (e.g. Activity #1, Sightseeing #1) exactly as Accommodation Tab */}
                    <input
                      type="text"
                      value={act.name}
                      onChange={(e) => updateItem(idx, 'name', e.target.value)}
                      placeholder={`Activity #${idx + 1}`}
                      className="flex-1 min-w-0 max-w-sm font-bold text-slate-900 text-sm bg-transparent border-b border-slate-300 hover:border-slate-400 focus:border-amber-500 focus:outline-none pb-0.5 hover:text-amber-800 transition-colors cursor-text"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    className="text-slate-400 hover:text-red-500 transition-colors p-1 cursor-pointer shrink-0"
                    title="Remove Item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Configuration Row: Costing Mode Toggle | Rate Input | Passenger Count (if per-person) | Subtotal */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                  
                  {/* 1. Costing Mode: Lump Sum vs Per Person */}
                  <div className="md:col-span-4">
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                      Costing Mode
                    </label>
                    <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200 text-xs">
                      <button
                        type="button"
                        onClick={() => updateItem(idx, 'pricing_mode', 'lumpsum')}
                        className={`flex-1 py-1.5 px-3 rounded-xl font-bold text-center transition-all cursor-pointer ${
                          isLumpSum
                            ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Lump Sum (Group)
                      </button>
                      <button
                        type="button"
                        onClick={() => updateItem(idx, 'pricing_mode', 'per_person')}
                        className={`flex-1 py-1.5 px-3 rounded-xl font-bold text-center transition-all cursor-pointer ${
                          !isLumpSum
                            ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Per Person
                      </button>
                    </div>
                  </div>

                  {/* 2. Cost / Rate Input */}
                  <div className={isLumpSum ? "md:col-span-5" : "md:col-span-3"}>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                      {isLumpSum ? `Lump Sum Cost (${activeSymbol})` : `Cost per Person (${activeSymbol})`}
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-slate-400 font-medium text-xs select-none">
                        {activeSymbol}
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="00.00"
                        value={getDisplayRate(act)}
                        onChange={(e) => updateItemRate(idx, e.target.value)}
                        className="w-full pl-7 pr-3 py-2 rounded-2xl border border-slate-200 text-sm font-bold text-slate-800 bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                      />
                    </div>
                  </div>

                  {/* 3. Passenger Count (Only shown for Per Person) */}
                  {!isLumpSum && (
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                        Pax Count
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min="1"
                          placeholder="00.00"
                          value={paxForThis !== undefined && paxForThis !== '' ? paxForThis : ''}
                          onChange={(e) => updateItem(idx, 'pax_count', e.target.value === '' ? '' : Math.max(1, parseInt(e.target.value) || 1))}
                          className="w-full pl-3 pr-10 py-2 rounded-2xl border border-slate-200 text-sm font-bold text-slate-800 bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                        />
                        <span className="absolute right-3 top-2.5 text-xs font-semibold text-slate-400 select-none">
                          Pax
                        </span>
                      </div>
                    </div>
                  )}

                  {/* 4. Subtotal Display */}
                  <div className="md:col-span-3 text-left md:text-right flex flex-col items-start md:items-end justify-center">
                    <span className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                      Total Cost
                    </span>
                    <div className="font-black text-slate-900 text-base whitespace-nowrap">
                      {activeSymbol}{displaySubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                    {currency !== 'INR' && (
                      <div className="text-[10px] text-slate-400 font-normal whitespace-nowrap">
                        {costCurrencyMode === 'INR'
                          ? `${currencySymbol}${subtotalBase.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                          : `₹${(subtotalBase * exchangeRate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                      </div>
                    )}
                  </div>

                </div>

                {/* Formula Breakdown Badge */}
                <div className="bg-amber-50/50 px-3 sm:px-4 py-2 rounded-xl text-xs text-amber-900 font-medium flex flex-wrap items-center justify-between gap-2 border border-amber-100">
                  <div className="flex items-center space-x-2">
                    <Calculator className="w-3.5 h-3.5 text-amber-700" />
                    <span>
                      {isLumpSum ? (
                        <>
                          <strong className="font-bold">Lump Sum Expense:</strong> Flat group cost of {activeSymbol}{displaySubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.
                        </>
                      ) : (
                        <>
                          <strong className="font-bold">Per-Person Formula:</strong> {activeSymbol}{(costCurrencyMode === 'INR' && currency !== 'INR' ? rateVal * exchangeRate : rateVal).toFixed(2)}/pax × {paxForThis} Pax = {activeSymbol}{displaySubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.
                        </>
                      )}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wide">
                    {isLumpSum ? 'Group Direct' : `${paxForThis} Units / Passes`}
                  </span>
                </div>

              </div>
            );
          })
        )}
      </div>

      {/* Detailed Expense Calculation Summary Table */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 space-y-3 shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <h4 className="font-bold text-slate-900 text-sm tracking-tight uppercase flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            <span>Activities & Other Expenses Calculation Summary Table</span>
          </h4>
        </div>

        {activities.length === 0 ? (
          <div className="text-center py-3 text-slate-400 text-xs font-medium">
            No expenses configured yet. Click "+ Add" above to create a cost estimate.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase text-[11px]">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Expense / Item Name</th>
                  <th className="py-2.5 px-3">Costing Mode</th>
                  <th className="py-2.5 px-3 text-right">Unit Rate ({activeSymbol})</th>
                  <th className="py-2.5 px-3 text-center">Pax Count</th>
                  <th className="py-2.5 px-3 text-right">Subtotal ({activeSymbol})</th>
                  <th className="py-2.5 px-3 text-right">% of Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {activities.map((act, idx) => {
                  const subtotal = calculateItemSubtotal(act);
                  const isLumpSum = act.pricing_mode === 'lumpsum';
                  const rateVal = parseFloat(act.rate) || 0;
                  const displayRate = costCurrencyMode === 'INR' && currency !== 'INR' ? rateVal * exchangeRate : rateVal;
                  const displaySubtotal = costCurrencyMode === 'INR' && currency !== 'INR' ? subtotal * exchangeRate : subtotal;
                  const pax = parseInt(act.pax_count !== undefined && act.pax_count !== '' ? act.pax_count : passengerCount) || 0;
                  const pct = grandTotalBase > 0 ? ((subtotal / grandTotalBase) * 100).toFixed(1) : '0.0';

                  return (
                    <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-3 text-slate-400 font-bold">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">
                        {act.name || `Activity #${idx + 1}`}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full font-bold text-[10px] ${
                          isLumpSum 
                            ? 'bg-purple-100 text-purple-800' 
                            : 'bg-blue-100 text-blue-800'
                        }`}>
                          {isLumpSum ? 'Lump Sum (Group)' : 'Per Person'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-800">
                        {activeSymbol}{displayRate.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-slate-800">
                        {isLumpSum ? 'Group' : `${pax} Pax`}
                      </td>
                      <td className="py-2.5 px-3 text-right font-black text-slate-900">
                        {activeSymbol}{displaySubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-500 font-semibold">{pct}%</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 font-black text-slate-900 bg-slate-50/80">
                  <td colSpan="3" className="py-3 px-3 uppercase tracking-wider text-xs">
                    Grand Total Activities & Other Expenses
                  </td>
                  <td className="py-3 px-3 text-right text-xs text-slate-500 font-medium">
                    {lumpsumCount}L + {perPersonCount}P
                  </td>
                  <td className="py-3 px-3 text-center text-sm font-bold text-slate-800">
                    {activities.reduce((sum, a) => sum + (a.pricing_mode === 'per_person' ? (parseInt(a.pax_count) || passengerCount) : passengerCount), 0)} Pax
                  </td>
                  <td className="py-3 px-3 text-right text-base text-[#92400E]">
                    {activeSymbol}{(costCurrencyMode === 'INR' && currency !== 'INR' ? grandTotalBase * exchangeRate : grandTotalBase).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 px-3 text-right text-xs text-slate-500 font-semibold">100%</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Navigation Buttons */}
      <div className="flex justify-between pt-4 border-t border-slate-100">
        <button
          type="button"
          onClick={onPrev}
          className="flex items-center space-x-2 px-5 py-2.5 rounded-2xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-sm transition-all cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Meals</span>
        </button>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex items-center space-x-2 px-6 py-2.5 rounded-2xl bg-[#FACC15] hover:bg-[#EAB308] text-[#854D0E] font-bold text-sm shadow-sm transition-all cursor-pointer"
        >
          <span>{isSubmitting ? 'Saving...' : 'Save & Proceed to Insurance / Visa'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

    </form>
  );
}
