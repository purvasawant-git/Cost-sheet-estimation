import React, { useState, useEffect } from 'react';
import { ArrowRight, ArrowLeft, Plus, Trash2, UtensilsCrossed, Users, CheckCircle2, AlertCircle, Calculator } from 'lucide-react';
import { getCurrencySymbol } from '../utils/currencies';

export default function Step6Meals({ trip, onSave, onNext, onPrev }) {
  const currency = trip?.basic_info?.currency || 'INR';
  const currencySymbol = getCurrencySymbol(currency);
  const exchangeRate = parseFloat(trip?.basic_info?.exchange_rate) || 1.0;
  const [costCurrencyMode, setCostCurrencyMode] = useState(currency);
  const activeSymbol = costCurrencyMode === 'INR' ? '₹' : currencySymbol;

  // Passenger count from roster with manual override support
  const totalStudents = Number(trip?.participants?.girls_count || 0) + Number(trip?.participants?.boys_count || 0);
  const totalFaculty = Number(trip?.participants?.female_faculty_count || 0) + Number(trip?.participants?.male_faculty_count || 0);
  const totalStaff = Number(trip?.participants?.female_staff_count || trip?.participants?.tour_managers_count || 0) + 
                     Number(trip?.participants?.male_staff_count || trip?.participants?.local_guides_count || 0);
  const rosterPax = totalStudents + totalFaculty + totalStaff || 0;

  const [passengerCount, setPassengerCount] = useState(rosterPax > 0 ? rosterPax : 7);
  const [expectedMealsCount, setExpectedMealsCount] = useState(8);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sync passenger count if roster updates
  useEffect(() => {
    if (rosterPax > 0) {
      setPassengerCount(rosterPax);
    }
  }, [rosterPax]);

  // Sync currency mode if trip currency changes
  useEffect(() => {
    if (currency) setCostCurrencyMode(currency);
  }, [currency]);

  // Default meal package structure
  const createDefaultPackage = (index = 1, defaultMeals = 4, defaultMode = 'lumpsum') => ({
    name: index === 1 ? 'Buffet Breakfast & Dinners' : `Meal Package #${index}`,
    meals_count: defaultMeals,
    pricing_mode: defaultMode, // 'lumpsum' | 'per_person'
    rate: '', // If lumpsum: total group cost. If per_person: rate per head per meal
  });

  const [packages, setPackages] = useState([
    createDefaultPackage(1, 4, 'lumpsum'),
    createDefaultPackage(2, 4, 'per_person')
  ]);

  // Sync state if trip?.meals exists
  useEffect(() => {
    if (trip?.meals && trip.meals.length > 0) {
      const parsed = [];
      let totalMealsFound = 0;

      trip.meals.forEach((m, idx) => {
        let details = null;
        if (m.notes) {
          try {
            details = JSON.parse(m.notes);
          } catch (e) {}
        }

        if (details && typeof details === 'object') {
          const mCount = parseInt(details.meals_count) || 1;
          totalMealsFound += mCount;
          parsed.push({
            name: details.name || m.meal_type || `Meal Package #${idx + 1}`,
            meals_count: mCount,
            pricing_mode: details.pricing_mode || (m.vendor_name?.toLowerCase().includes('per person') ? 'per_person' : 'lumpsum'),
            rate: details.rate !== undefined && details.rate !== null ? details.rate : (parseFloat(m.total_cost) || ''),
          });
          if (details.pax_count) {
            setPassengerCount(details.pax_count);
          }
        } else {
          parsed.push({
            name: m.meal_type || `Meal Package #${idx + 1}`,
            meals_count: 1,
            pricing_mode: 'lumpsum',
            rate: parseFloat(m.total_cost) || '',
          });
          totalMealsFound += 1;
        }
      });

      if (parsed.length > 0) {
        setPackages(parsed);
        if (totalMealsFound > 0) {
          setExpectedMealsCount(totalMealsFound);
        }
      }
    }
  }, [trip]);

  // Package Management
  const addPackage = () => {
    setPackages(prev => {
      const nextIdx = prev.length + 1;
      const currentAlloc = prev.reduce((sum, p) => sum + (parseInt(p.meals_count) || 0), 0);
      const remainingMeals = Math.max(1, expectedMealsCount - currentAlloc);
      return [
        ...prev,
        createDefaultPackage(nextIdx, remainingMeals > 0 ? remainingMeals : 2, 'per_person')
      ];
    });
  };

  const removePackage = (index) => {
    setPackages(prev => prev.filter((_, i) => i !== index));
  };

  const updatePackage = (index, field, val) => {
    setPackages(prev => {
      const copy = [...prev];
      if (!copy[index]) return prev;
      copy[index] = { ...copy[index], [field]: val };
      return copy;
    });
  };

  // Fare/Cost Input with currency conversion
  const updatePackageRate = (index, rawVal) => {
    setPackages(prev => {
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

  const getDisplayRate = (pkg) => {
    if (costCurrencyMode === 'INR' && currency !== 'INR') {
      if (pkg._inr_rate !== undefined) return pkg._inr_rate;
      const baseRate = parseFloat(pkg.rate) || 0;
      return baseRate > 0 ? (baseRate * exchangeRate).toFixed(2) : '';
    }
    return pkg.rate !== undefined && pkg.rate !== null && pkg.rate !== '' ? pkg.rate : '';
  };

  // Subtotal calculation per package in base currency
  const calculatePackageSubtotal = (pkg) => {
    const mealsCount = parseInt(pkg.meals_count) || 0;
    const rateNum = parseFloat(pkg.rate) || 0;
    const pax = parseInt(passengerCount) || 0;

    if (pkg.pricing_mode === 'lumpsum') {
      // Lumpsum amount is for ONE meal, multiplied by the number of meals
      return mealsCount * rateNum;
    } else {
      // Per person cost per meal
      return mealsCount * rateNum * pax;
    }
  };

  // Totals & Tallies
  const totalAllocatedMeals = packages.reduce((sum, p) => sum + (parseInt(p.meals_count) || 0), 0);
  const isMealsBalanced = expectedMealsCount > 0 && totalAllocatedMeals === expectedMealsCount;
  const isMealsOver = expectedMealsCount > 0 && totalAllocatedMeals > expectedMealsCount;

  const lumpsumMealsCount = packages
    .filter(p => p.pricing_mode === 'lumpsum')
    .reduce((sum, p) => sum + (parseInt(p.meals_count) || 0), 0);

  const perPersonMealsCount = packages
    .filter(p => p.pricing_mode === 'per_person')
    .reduce((sum, p) => sum + (parseInt(p.meals_count) || 0), 0);

  const grandTotalBase = packages.reduce((sum, p) => sum + calculatePackageSubtotal(p), 0);

  // Submit Handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const mealsToSave = packages.map((pkg, idx) => {
        const subtotal = calculatePackageSubtotal(pkg);
        return {
          meal_type: pkg.name || `Meal Package #${idx + 1}`,
          vendor_name: pkg.pricing_mode === 'lumpsum' ? 'Lumpsum (Group Cost)' : 'Per Person Rate',
          total_cost: subtotal,
          notes: JSON.stringify({
            name: pkg.name,
            meals_count: parseInt(pkg.meals_count) || 0,
            pricing_mode: pkg.pricing_mode,
            rate: parseFloat(pkg.rate) || 0,
            pax_count: parseInt(passengerCount) || 0,
            expected_total_meals: parseInt(expectedMealsCount) || 0,
            total_cost: subtotal
          })
        };
      });

      if (onSave) await onSave(mealsToSave);
      if (onNext) onNext();
    } catch (err) {
      console.error("Save error:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-[#EEE9DF] p-5 md:p-6 shadow-xs space-y-4">
      
      {/* Header Pill & Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-block px-4 py-1.5 rounded-full bg-[#FEF3C7] text-[#92400E] font-semibold text-xs tracking-wide uppercase">
            Step 5: Meal Packages & Cost Estimation
          </div>
        </div>

        {/* Action Buttons & Currency Toggle */}
        <div className="flex items-center space-x-3">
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

      {/* Streamlined Meals Tally Controls (No background box) */}
      <div className="flex flex-wrap items-center justify-between text-xs gap-3 py-1">
        <div className="flex flex-wrap items-center gap-3">
          {/* Supposed / Planned Total Meals */}
          <div className="flex items-center space-x-1.5 font-bold text-slate-700">
            <UtensilsCrossed className="w-4 h-4 text-amber-700 shrink-0" />
            <span>Planned Meals:</span>
            <input
              type="number"
              min="1"
              placeholder="00.00"
              value={expectedMealsCount !== undefined && expectedMealsCount !== '' ? expectedMealsCount : ''}
              onChange={(e) => setExpectedMealsCount(e.target.value === '' ? '' : Math.max(1, parseInt(e.target.value) || 1))}
              className="w-14 px-2 py-1 rounded-xl border border-slate-200 font-bold text-slate-900 text-center bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
            />
          </div>

          {/* Passenger Count */}
          <div className="flex items-center space-x-1 text-slate-600">
            <span>• Pax:</span>
            <span className="font-bold text-slate-800 px-2 py-0.5 rounded-lg bg-slate-50 border border-slate-200">
              {passengerCount} Pax
            </span>
          </div>

          {/* Allocation Breakdown */}
          <div className="flex items-center space-x-1 text-slate-600 hidden sm:inline-flex">
            <span>• Allocated:</span>
            <span className="font-bold text-slate-800">
              {totalAllocatedMeals} / {expectedMealsCount}
            </span>
            <span className="text-slate-400 text-[11px]">
              ({lumpsumMealsCount} Lumpsum + {perPersonMealsCount} Per Person)
            </span>
          </div>
        </div>

        {/* Live Tally Status Badge */}
        <div>
          {isMealsBalanced ? (
            <span className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs border border-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>✓ All {expectedMealsCount} Meals Tallied</span>
            </span>
          ) : (
            <span className={`inline-flex items-center space-x-1 px-3 py-1 rounded-full font-bold text-xs border ${
              isMealsOver 
                ? 'bg-rose-100 text-rose-800 border-rose-300' 
                : 'bg-amber-100 text-amber-800 border-amber-300'
            }`}>
              <AlertCircle className="w-3.5 h-3.5" />
              <span>
                {isMealsOver 
                  ? `${totalAllocatedMeals - expectedMealsCount} Meals Over Planned` 
                  : `${expectedMealsCount - totalAllocatedMeals} Meals Remaining`}
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Meal Package Cards List */}
      <div className="space-y-5 mb-7">
        {packages.length === 0 ? (
          <div className="relative text-center py-8 px-4 border border-dashed border-slate-200 rounded-2xl bg-white/60 text-slate-500 text-xs font-medium flex flex-col items-center justify-center space-y-3">
            <span>No meal packages configured yet.</span>
            <button
              type="button"
              onClick={addPackage}
              className="flex items-center space-x-2 px-5 py-2.5 rounded-2xl bg-[#FEF08A] hover:bg-[#FACC15] text-[#854D0E] font-bold text-xs shadow-2xs border border-[#FDE68A] transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#854D0E]" />
              <span>Add Meal Package</span>
            </button>
            <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 z-20">
              <button
                type="button"
                onClick={addPackage}
                title="Add Meal Package"
                className="w-10 h-10 rounded-full bg-white hover:bg-amber-50/60 border-2 border-[#EAB308] hover:border-[#CA8A04] text-[#EAB308] hover:text-[#CA8A04] shadow-xs flex items-center justify-center transition-all hover:scale-110 cursor-pointer"
              >
                <Plus className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>
          </div>
        ) : (
          packages.map((pkg, idx) => {
            const subtotalBase = calculatePackageSubtotal(pkg);
            const isLumpsum = pkg.pricing_mode === 'lumpsum';
            const mCount = parseInt(pkg.meals_count) || 0;
            const rateVal = parseFloat(pkg.rate) || 0;

            const displaySubtotal = costCurrencyMode === 'INR' && currency !== 'INR'
              ? subtotalBase * exchangeRate
              : subtotalBase;

            return (
              <div key={idx} className="bg-white rounded-3xl border border-slate-200/90 p-6 space-y-5 shadow-2xs relative">
                
                {/* Top Row: Package Name & Delete */}
                <div className="flex items-center justify-between pb-2">
                  <div className="flex items-center space-x-3 flex-1 mr-4">
                    <span className="w-6 h-6 rounded-full bg-amber-100 text-[#854D0E] font-bold text-xs flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={pkg.name !== undefined ? pkg.name : ''}
                      onChange={(e) => updatePackage(idx, 'name', e.target.value)}
                      placeholder={`Meal Package #${idx + 1}`}
                      className="font-bold text-slate-900 text-sm bg-transparent border-b border-slate-300 hover:border-slate-400 focus:border-amber-500 focus:outline-none pb-0.5 w-full max-w-sm hover:text-amber-800 transition-colors cursor-text"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => removePackage(idx)}
                    className="text-slate-400 hover:text-red-500 transition-colors p-1 cursor-pointer shrink-0"
                    title="Remove Meal Package"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Configuration Row: Meals Count | Mode Toggle | Rate Input | Package Total */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                  
                  {/* 1. Number of Meals */}
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                      No. of Meals
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="1"
                        value={pkg.meals_count !== undefined && pkg.meals_count !== '' ? pkg.meals_count : ''}
                        onChange={(e) => updatePackage(idx, 'meals_count', e.target.value === '' ? '' : Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-full pl-3 pr-16 py-2 rounded-2xl border border-slate-200 text-sm font-bold text-slate-800 bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                        placeholder="00.00"
                      />
                      <span className="absolute right-3 top-2.5 text-xs font-semibold text-slate-400 select-none">
                        Meals
                      </span>
                    </div>
                  </div>

                  {/* 2. Pricing Mode Toggle: Lumpsum vs Per Person */}
                  <div className="md:col-span-4">
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                      Costing Mode
                    </label>
                    <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200 text-xs">
                      <button
                        type="button"
                        onClick={() => updatePackage(idx, 'pricing_mode', 'lumpsum')}
                        className={`flex-1 py-1.5 px-2 rounded-xl font-bold text-center transition-all cursor-pointer ${
                          isLumpsum
                            ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Lumpsum (Group)
                      </button>
                      <button
                        type="button"
                        onClick={() => updatePackage(idx, 'pricing_mode', 'per_person')}
                        className={`flex-1 py-1.5 px-2 rounded-xl font-bold text-center transition-all cursor-pointer ${
                          !isLumpsum
                            ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Per Person
                      </button>
                    </div>
                  </div>

                  {/* 3. Cost / Rate Input */}
                  <div className="md:col-span-3">
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                      {isLumpsum ? `Lump Sum Rate / Meal (${activeSymbol})` : `Cost / Person / Meal (${activeSymbol})`}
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
                        value={getDisplayRate(pkg)}
                        onChange={(e) => updatePackageRate(idx, e.target.value)}
                        className="w-full pl-7 pr-3 py-2 rounded-2xl border border-slate-200 text-sm font-bold text-slate-800 bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                      />
                    </div>
                  </div>

                  {/* 4. Package Subtotal */}
                  <div className="md:col-span-3 text-right flex flex-col items-end justify-center">
                    <span className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Total Cost
                    </span>
                    <div className="font-black text-slate-900 text-base sm:text-lg whitespace-nowrap">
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

                {/* Calculation Detail Formula Note */}
                <div className="bg-amber-50/50 px-4 py-2 rounded-xl text-xs text-amber-900 font-medium flex items-center justify-between border border-amber-100">
                  <div className="flex items-center space-x-2">
                    <Calculator className="w-3.5 h-3.5 text-amber-700" />
                    <span>
                      {isLumpsum ? (
                        <>
                          <strong className="font-bold">Lumpsum Group Package:</strong> {mCount} meal{mCount !== 1 ? 's' : ''} × {activeSymbol}{(costCurrencyMode === 'INR' && currency !== 'INR' ? rateVal * exchangeRate : rateVal).toFixed(2)}/meal = {activeSymbol}{displaySubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </>
                      ) : (
                        <>
                          <strong className="font-bold">Per-Person Rate Formula:</strong> {mCount} Meals × {activeSymbol}{(costCurrencyMode === 'INR' && currency !== 'INR' ? rateVal * exchangeRate : rateVal).toFixed(2)}/pax × {passengerCount} Pax = {activeSymbol}{displaySubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </>
                      )}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wide">
                    {isLumpsum ? `${mCount} Meals Lump Sum` : `${mCount * passengerCount} Plate Counts`}
                  </span>
                </div>

                {/* Plus button inside a circle half on the bottom line of the added card */}
                {idx === packages.length - 1 && (
                  <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 z-20">
                    <button
                      type="button"
                      onClick={addPackage}
                      title="Add Meal Package"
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

      {/* Detailed Meal Cost Calculation Summary Table */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 space-y-3 shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <h4 className="font-bold text-slate-900 text-sm tracking-tight uppercase flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            <span>Meal Cost Calculation Summary Table</span>
          </h4>
        </div>

        {packages.length === 0 ? (
          <div className="text-center py-3 text-slate-400 text-xs font-medium">
            No meal packages configured yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase text-[11px]">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Meal Package</th>
                  <th className="py-2.5 px-3">Pricing Mode</th>
                  <th className="py-2.5 px-3 text-center">Meals Count</th>
                  <th className="py-2.5 px-3 text-right">Rate / Cost ({activeSymbol})</th>
                  <th className="py-2.5 px-3 text-center">Pax Count</th>
                  <th className="py-2.5 px-3 text-right">Subtotal ({activeSymbol})</th>
                  <th className="py-2.5 px-3 text-right">% of Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {packages.map((pkg, idx) => {
                  const subtotal = calculatePackageSubtotal(pkg);
                  const isLumpsum = pkg.pricing_mode === 'lumpsum';
                  const rateVal = parseFloat(pkg.rate) || 0;
                  const displayRate = costCurrencyMode === 'INR' && currency !== 'INR' ? rateVal * exchangeRate : rateVal;
                  const displaySubtotal = costCurrencyMode === 'INR' && currency !== 'INR' ? subtotal * exchangeRate : subtotal;
                  const pct = grandTotalBase > 0 ? ((subtotal / grandTotalBase) * 100).toFixed(1) : '0.0';

                  return (
                    <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-3 text-slate-400 font-bold">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">{pkg.name || `Package #${idx + 1}`}</td>
                      <td className="py-2.5 px-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full font-bold text-[10px] ${
                          isLumpsum 
                            ? 'bg-purple-100 text-purple-800' 
                            : 'bg-blue-100 text-blue-800'
                        }`}>
                          {isLumpsum ? 'Lumpsum (Group)' : 'Per Person'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-slate-800">{pkg.meals_count} Meals</td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-800">
                        {activeSymbol}{displayRate.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-slate-800">
                        {isLumpsum ? 'Group' : `${passengerCount} Pax`}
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
                    Grand Total Meals Cost
                  </td>
                  <td className="py-3 px-3 text-center text-sm font-bold text-slate-800">
                    {totalAllocatedMeals} Meals
                  </td>
                  <td className="py-3 px-3 text-right text-xs text-slate-500 font-medium">
                    {lumpsumMealsCount}L + {perPersonMealsCount}P
                  </td>
                  <td className="py-3 px-3 text-center text-sm font-bold text-slate-800">
                    {passengerCount} Pax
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

      {/* Nav Buttons */}
      <div className="flex justify-between pt-4 border-t border-slate-100">
        <button
          type="button"
          onClick={onPrev}
          className="flex items-center space-x-2 px-5 py-2.5 rounded-2xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-sm transition-all cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Travel</span>
        </button>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex items-center space-x-2 px-6 py-2.5 rounded-2xl bg-[#FACC15] hover:bg-[#EAB308] text-[#854D0E] font-bold text-sm shadow-sm transition-all cursor-pointer"
        >
          <span>{isSubmitting ? 'Saving...' : 'Save & Proceed to Activities & Other Expenses'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

    </form>
  );
}
