import React, { useState, useEffect } from 'react';
import { 
  ArrowRight, 
  ArrowLeft, 
  Plus, 
  Trash2, 
  ShieldCheck, 
  Users, 
  Calculator 
} from 'lucide-react';
import { getCurrencySymbol } from '../utils/currencies';

export default function Step8VisaInsurance({ trip, onSave, onNext, onPrev }) {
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

  // Default requirement structure: 1st defaults to Insurance, 2nd to Visa, 3rd+ to Requirement
  const createDefaultItem = (existingItems = []) => {
    let defaultName = 'Insurance #1';
    let reqType = 'insurance';

    const hasInsurance = existingItems.some(i => i.req_type === 'insurance' || (i.name && i.name.toLowerCase().includes('insurance')));
    const hasVisa = existingItems.some(i => i.req_type === 'visa' || (i.name && i.name.toLowerCase().includes('visa')));

    if (!hasInsurance) {
      defaultName = 'Insurance #1';
      reqType = 'insurance';
    } else if (!hasVisa) {
      defaultName = 'Visa #1';
      reqType = 'visa';
    } else {
      const nextIdx = existingItems.length + 1;
      defaultName = `Requirement #${nextIdx}`;
      reqType = 'insurance';
    }

    return {
      name: defaultName,
      req_type: reqType,
      per_person_cost: '', // Vacant placeholder 0.00
      total_applicants: passengerCount,
    };
  };

  const [requirements, setRequirements] = useState([]);

  // Sync state from trip?.insurances and trip?.visas (Insurance first, then Visa)
  useEffect(() => {
    const combined = [];

    if (trip?.insurances && trip.insurances.length > 0) {
      trip.insurances.forEach((i, idx) => {
        combined.push({
          name: i.provider || `Insurance #${idx + 1}`,
          req_type: 'insurance',
          per_person_cost: parseFloat(i.per_person_cost) || '',
          total_applicants: parseInt(i.total_insured) || passengerCount,
        });
      });
    }

    if (trip?.visas && trip.visas.length > 0) {
      trip.visas.forEach((v, idx) => {
        combined.push({
          name: v.country || `Visa #${idx + 1}`,
          req_type: 'visa',
          per_person_cost: parseFloat(v.per_person_cost) || '',
          total_applicants: parseInt(v.total_applicants) || passengerCount,
        });
      });
    }

    if (combined.length > 0) {
      setRequirements(combined);
    }
  }, [trip]);

  // Management functions
  const addRequirement = () => {
    setRequirements(prev => [...prev, createDefaultItem(prev)]);
  };

  const removeRequirement = (index) => {
    setRequirements(prev => prev.filter((_, i) => i !== index));
  };

  const updateRequirement = (index, field, val) => {
    setRequirements(prev => {
      const copy = [...prev];
      if (!copy[index]) return prev;
      copy[index] = { ...copy[index], [field]: val };
      return copy;
    });
  };

  // Cost rate updater with currency conversion
  const updateRequirementRate = (index, rawVal) => {
    setRequirements(prev => {
      const copy = [...prev];
      if (!copy[index]) return prev;
      const item = { ...copy[index] };

      if (costCurrencyMode === 'INR' && currency !== 'INR') {
        item._inr_rate = rawVal;
        const num = parseFloat(rawVal) || 0;
        item.per_person_cost = rawVal !== '' ? (num / exchangeRate).toFixed(4) : '';
      } else {
        item.per_person_cost = rawVal;
        item._inr_rate = rawVal !== '' ? (parseFloat(rawVal) * exchangeRate).toFixed(2) : '';
      }

      copy[index] = item;
      return copy;
    });
  };

  const getDisplayRate = (req) => {
    if (costCurrencyMode === 'INR' && currency !== 'INR') {
      if (req._inr_rate !== undefined) return req._inr_rate;
      const baseRate = parseFloat(req.per_person_cost) || 0;
      return baseRate > 0 ? (baseRate * exchangeRate).toFixed(2) : '';
    }
    return req.per_person_cost !== undefined && req.per_person_cost !== null && req.per_person_cost !== '' ? req.per_person_cost : '';
  };

  // Subtotal calculation in base currency
  const calculateItemSubtotal = (req) => {
    const rateNum = parseFloat(req.per_person_cost) || 0;
    const pax = parseInt(req.total_applicants !== undefined && req.total_applicants !== '' ? req.total_applicants : passengerCount) || 0;
    return rateNum * pax;
  };

  // Grand Total in base currency
  const grandTotalBase = requirements.reduce((sum, r) => sum + calculateItemSubtotal(r), 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const payload = requirements.map((req, idx) => {
        const subtotal = calculateItemSubtotal(req);
        const pax = parseInt(req.total_applicants !== undefined && req.total_applicants !== '' ? req.total_applicants : passengerCount) || 0;
        const isInsurance = req.req_type === 'insurance' || (req.name && req.name.toLowerCase().includes('insurance'));

        return {
          req_type: isInsurance ? 'insurance' : 'visa',
          name: req.name.trim() || `Requirement #${idx + 1}`,
          per_person_cost: parseFloat(req.per_person_cost) || 0,
          total_applicants: pax,
          total_cost: subtotal,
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
      
      {/* Header Pill & Top Controls: Currency Toggle & Add Requirement */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-block px-4 py-1.5 rounded-full bg-[#FEF3C7] text-[#92400E] font-semibold text-xs tracking-wide uppercase">
            Step 7: Insurance / Visa
          </div>
        </div>

        {/* Currency Toggle & Add Requirement Button */}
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
        </div>
      </div>

      {/* Requirements List */}
      <div className="space-y-4 mb-7">
        {requirements.length === 0 ? (
          <div className="relative text-center py-8 px-4 border border-dashed border-slate-200 rounded-2xl bg-white/60 text-slate-500 text-xs font-medium flex flex-col items-center justify-center space-y-3">
            <div className="flex items-center space-x-2 text-slate-500">
              <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
              <span>No insurance or visa requirements added yet.</span>
            </div>
            <button
              type="button"
              onClick={addRequirement}
              className="flex items-center space-x-2 px-5 py-2.5 rounded-2xl bg-[#FEF08A] hover:bg-[#FACC15] text-[#854D0E] font-bold text-xs shadow-2xs border border-[#FDE68A] transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#854D0E]" />
              <span>Add Requirement</span>
            </button>
            <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 z-20">
              <button
                type="button"
                onClick={addRequirement}
                title="Add Requirement"
                className="w-10 h-10 rounded-full bg-white hover:bg-amber-50/60 border-2 border-[#EAB308] hover:border-[#CA8A04] text-[#EAB308] hover:text-[#CA8A04] shadow-xs flex items-center justify-center transition-all hover:scale-110 cursor-pointer"
              >
                <Plus className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>
          </div>
        ) : (
          requirements.map((req, idx) => {
            const subtotalBase = calculateItemSubtotal(req);
            const paxForThis = parseInt(req.total_applicants !== undefined && req.total_applicants !== '' ? req.total_applicants : passengerCount) || 0;
            const rateVal = parseFloat(req.per_person_cost) || 0;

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

                    {/* Overridable Name Input (e.g. Visa #1, Insurance #1) exactly as Accommodation Tab */}
                    <input
                      type="text"
                      value={req.name}
                      onChange={(e) => updateRequirement(idx, 'name', e.target.value)}
                      placeholder="e.g. Schengen Tourist Visa / Tata AIG Travel Guard"
                      className="flex-1 min-w-0 max-w-sm font-bold text-slate-900 text-sm bg-transparent border-b border-slate-300 hover:border-slate-400 focus:border-amber-500 focus:outline-none pb-0.5 hover:text-amber-800 transition-colors cursor-text"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => removeRequirement(idx)}
                    className="text-slate-400 hover:text-red-500 transition-colors p-1 cursor-pointer shrink-0"
                    title="Remove Requirement"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Configuration Row: Rate Input | Applicants Count | Subtotal */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                  
                  {/* 1. Cost per Person / Pax */}
                  <div className="md:col-span-5">
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                      Per Pax Fee ({activeSymbol})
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
                        value={getDisplayRate(req)}
                        onChange={(e) => updateRequirementRate(idx, e.target.value)}
                        className="w-full pl-7 pr-3 py-2 rounded-2xl border border-slate-200 text-sm font-bold text-slate-800 bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                      />
                    </div>
                  </div>

                  {/* 2. Total Applicants / Insured Count */}
                  <div className="md:col-span-4">
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                      Total Applicants / Insured
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="1"
                        placeholder="00.00"
                        value={paxForThis !== undefined && paxForThis !== '' ? paxForThis : ''}
                        onChange={(e) => updateRequirement(idx, 'total_applicants', e.target.value === '' ? '' : Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-full pl-3 pr-16 py-2 rounded-2xl border border-slate-200 text-sm font-bold text-slate-800 bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                      />
                      <span className="absolute right-3 top-2.5 text-xs font-semibold text-slate-400 select-none">
                        Applicants
                      </span>
                    </div>
                  </div>

                  {/* 3. Subtotal Display */}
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
                      <strong className="font-bold">Rate Formula:</strong> {activeSymbol}{(costCurrencyMode === 'INR' && currency !== 'INR' ? rateVal * exchangeRate : rateVal).toFixed(2)}/pax × {paxForThis} Applicants = {activeSymbol}{displaySubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wide">
                    {paxForThis} Applications / Policies
                  </span>
                </div>

                {/* Plus button inside a circle half on the bottom line of the added card */}
                {idx === requirements.length - 1 && (
                  <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 z-20">
                    <button
                      type="button"
                      onClick={addRequirement}
                      title="Add Requirement"
                      className="w-10 h-10 rounded-full bg-white hover:bg-amber-50/60 border-2 border-[#EAB308] hover:border-[#CA8A04] text-[#EAB308] hover:text-[#CA8A04] shadow-xs flex items-center justify-center transition-all hover:scale-110 cursor-pointer"
                    >
                      <Plus className="w-5 h-5 stroke-[2.5]" />
                    </button>
                  </div>
                )}

              </div>
            );
          })
        )}
      </div>

      {/* Detailed Calculation Summary Table */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 space-y-3 shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <h4 className="font-bold text-slate-900 text-sm tracking-tight uppercase flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            <span>Insurance / Visa Cost Calculation Summary Table</span>
          </h4>
        </div>

        {requirements.length === 0 ? (
          <div className="text-center py-3 text-slate-400 text-xs font-medium">
            No requirements configured yet. Click "+ Add Requirement" above to create a cost estimate.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase text-[11px]">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Requirement / Policy / Country</th>
                  <th className="py-2.5 px-3 text-right">Per Pax Fee ({activeSymbol})</th>
                  <th className="py-2.5 px-3 text-center">Applicants / Insured</th>
                  <th className="py-2.5 px-3 text-right">Subtotal ({activeSymbol})</th>
                  <th className="py-2.5 px-3 text-right">% of Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {requirements.map((req, idx) => {
                  const subtotal = calculateItemSubtotal(req);
                  const rateVal = parseFloat(req.per_person_cost) || 0;
                  const displayRate = costCurrencyMode === 'INR' && currency !== 'INR' ? rateVal * exchangeRate : rateVal;
                  const displaySubtotal = costCurrencyMode === 'INR' && currency !== 'INR' ? subtotal * exchangeRate : subtotal;
                  const pax = parseInt(req.total_applicants !== undefined && req.total_applicants !== '' ? req.total_applicants : passengerCount) || 0;
                  const pct = grandTotalBase > 0 ? ((subtotal / grandTotalBase) * 100).toFixed(1) : '0.0';

                  return (
                    <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-3 text-slate-400 font-bold">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">
                        {req.name || `Requirement #${idx + 1}`}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-800">
                        {activeSymbol}{displayRate.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-slate-800">
                        {pax} Pax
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
                  <td colSpan="2" className="py-3 px-3 uppercase tracking-wider text-xs">
                    Grand Total Insurance / Visa Cost
                  </td>
                  <td className="py-3 px-3 text-right text-xs text-slate-500 font-medium">
                    {requirements.length} Requirements
                  </td>
                  <td className="py-3 px-3 text-center text-sm font-bold text-slate-800">
                    {requirements.reduce((sum, r) => sum + (parseInt(r.total_applicants) || passengerCount), 0)} Pax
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
          <span>Back to Activities & Expenses</span>
        </button>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex items-center space-x-2 px-6 py-2.5 rounded-2xl bg-[#FACC15] hover:bg-[#EAB308] text-[#854D0E] font-bold text-sm shadow-sm transition-all cursor-pointer"
        >
          <span>{isSubmitting ? 'Saving...' : 'Save & Proceed to Overheads'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

    </form>
  );
}
