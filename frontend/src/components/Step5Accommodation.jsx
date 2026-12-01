import React, { useState, useEffect } from 'react';
import { ArrowRight, ArrowLeft, Plus, Trash2, Bed, Moon, Utensils } from 'lucide-react';
import { api } from '../api/client';
import { getCurrencySymbol } from '../utils/currencies';

export default function Step5Accommodation({ trip, onSave, onNext, onPrev }) {
  const [accommodations, setAccommodations] = useState(trip?.accommodations || []);
  const [roomCalc, setRoomCalc] = useState(null);
  const [loadingCalc, setLoadingCalc] = useState(false);

  const isDmc = Boolean(trip?.is_dmc);

  const currency = trip?.basic_info?.currency || 'INR';
  const currencySymbol = getCurrencySymbol(currency);
  const exchangeRate = parseFloat(trip?.basic_info?.exchange_rate) || 1.0;
  
  // Total roster passengers for DMC mode
  const rosterTotalPax = (
    Number(trip?.participants?.girls_count || 0) +
    Number(trip?.participants?.boys_count || 0) +
    Number(trip?.participants?.female_faculty_count || 0) +
    Number(trip?.participants?.male_faculty_count || 0) +
    Number(trip?.participants?.female_staff_count || 0) +
    Number(trip?.participants?.male_staff_count || 0)
  ) || Number(trip?.participants?.total_pax || 0) || 1;
  
  // Complimentary non-paying pax for FOC accommodation
  const focCount = Number(trip?.participants?.foc_count || 0);
  const focRoomType = trip?.participants?.foc_room_type || 'Single';
  
  // Authoritative trip duration calculated solely from start date and end date
  const sDate = trip?.basic_info?.travel_start_date || '';
  const eDate = trip?.basic_info?.travel_end_date || '';
  let tripNights = 0;
  if (sDate && eDate) {
    const s = new Date(sDate);
    const e = new Date(eDate);
    if (!isNaN(s.getTime()) && !isNaN(e.getTime())) {
      tripNights = Math.max(0, Math.round((e.getTime() - s.getTime()) / (1000 * 3600 * 24)));
    }
  } else {
    tripNights = Math.max(0, parseInt(trip?.duration_nights) || 0);
  }
  const tripDays = tripNights + 1;

  const [costCurrencyMode, setCostCurrencyMode] = useState(currency);
  const activeSymbol = costCurrencyMode === 'INR' ? '₹' : currencySymbol;

  // Sync currency mode if trip currency changes
  useEffect(() => {
    if (currency) {
      setCostCurrencyMode(currency);
      setAccommodations(prev => prev.map(a => ({
        ...a,
        currency_mode: a.currency_mode || currency
      })));
    }
  }, [currency]);

  const handleGlobalCurrencyChange = (newMode) => {
    setCostCurrencyMode(newMode);
    setAccommodations(prev => prev.map(item => {
      const copy = { ...item, currency_mode: newMode };
      if (newMode === 'INR' && currency !== 'INR') {
        if (copy.single_room_cost) copy._inr_single_room_cost = (parseFloat(copy.single_room_cost) * exchangeRate).toFixed(2);
        if (copy.double_room_cost) copy._inr_double_room_cost = (parseFloat(copy.double_room_cost) * exchangeRate).toFixed(2);
        if (copy.triple_room_cost) copy._inr_triple_room_cost = (parseFloat(copy.triple_room_cost) * exchangeRate).toFixed(2);
        if (copy.cost_per_room_night) copy._inr_rate = (parseFloat(copy.cost_per_room_night) * exchangeRate).toFixed(2);
      }
      return copy;
    }));
  };

  const updateAccCurrency = (index, newCurrency) => {
    setAccommodations(prev => {
      return prev.map((item, i) => {
        if (i !== index) return item;
        const copy = { ...item, currency_mode: newCurrency };
        if (newCurrency === 'INR' && currency !== 'INR') {
          if (copy.single_room_cost) copy._inr_single_room_cost = (parseFloat(copy.single_room_cost) * exchangeRate).toFixed(2);
          if (copy.double_room_cost) copy._inr_double_room_cost = (parseFloat(copy.double_room_cost) * exchangeRate).toFixed(2);
          if (copy.triple_room_cost) copy._inr_triple_room_cost = (parseFloat(copy.triple_room_cost) * exchangeRate).toFixed(2);
          if (copy.cost_per_room_night) copy._inr_rate = (parseFloat(copy.cost_per_room_night) * exchangeRate).toFixed(2);
        }
        return copy;
      });
    });
  };

  const formatCostValue = (val) => {
    if (val === undefined || val === null || val === '' || parseFloat(val) === 0) {
      return '';
    }
    return val;
  };

  // Helper to add days to a YYYY-MM-DD date string
  const addDaysToDate = (dateStr, days) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return '';
      d.setDate(d.getDate() + days);
      return d.toISOString().split('T')[0];
    } catch {
      return '';
    }
  };

  // Sync state when trip prop changes
  useEffect(() => {
    if (trip?.accommodations && trip.accommodations.length > 0) {
      setAccommodations(trip.accommodations);
    }
    runRoomAllocationPreview();
  }, [trip]);

  // Calculate current sum of nights across all hotels
  const totalHotelNights = accommodations.reduce((sum, a) => sum + (parseInt(a.nights) || 0), 0);
  const isSynchronized = accommodations.length > 0 && totalHotelNights === tripNights;

  const addAccommodation = () => {
    const nextIdx = accommodations.length + 1;
    // Calculate nights for the new hotel automatically:
    // If first hotel, default to all trip nights.
    // Otherwise, allocate remaining trip nights, or default to 1.
    const allocatedSoFar = accommodations.reduce((sum, a) => sum + (parseInt(a.nights) || 0), 0);
    const remainingNights = tripNights - allocatedSoFar;
    const newHotelNights = accommodations.length === 0 
      ? Math.max(1, tripNights) 
      : (remainingNights > 0 ? remainingNights : 1);

    // Check-in date automatically follows previous hotel's check-out date if available
    let checkIn = trip?.basic_info?.travel_start_date || '';
    if (accommodations.length > 0 && checkIn) {
      checkIn = addDaysToDate(checkIn, allocatedSoFar);
    }
    const checkOut = addDaysToDate(checkIn, newHotelNights);

    const newHotel = {
      hotel_name: `Hotel #${nextIdx}`,
      nights: newHotelNights,
      check_in: checkIn,
      check_out: checkOut,
      student_room_type: isDmc ? 'DMC Per Person' : (trip?.participants?.student_room_type || 'Triple'),
      single_rooms_count: isDmc ? 0 : (roomCalc?.totals?.single || 0),
      double_rooms_count: isDmc ? 0 : (roomCalc?.totals?.double || 0),
      triple_rooms_count: isDmc ? 0 : (roomCalc?.totals?.triple || 0),
      pax_count: rosterTotalPax,
      single_room_cost: 0,
      double_room_cost: 0,
      triple_room_cost: 0,
      meal_included: false,
      cost_per_room_night: 0,
      total_room_cost: 0,
    };

    setAccommodations(prev => [...prev, newHotel]);
  };

  // FOC Room & Subtotal Calculation Helper
  const computeAccRoomCost = (item, nightsVal) => {
    const single = parseInt(item.single_rooms_count) || 0;
    const dbl = parseInt(item.double_rooms_count) || 0;
    const triple = parseInt(item.triple_rooms_count) || 0;

    const singleRate = parseFloat(item.single_room_cost) || 0;
    const dblRate = parseFloat(item.double_room_cost) || 0;
    const tripleRate = parseFloat(item.triple_room_cost) || 0;

    const hotelNights = nightsVal !== undefined ? (nightsVal === '' ? 0 : parseInt(nightsVal) || 0) : (parseInt(item.nights) || 0);

    let freeSingle = 0;
    let freeDbl = 0;
    let freeTriple = 0;

    if (focCount > 0) {
      if (focRoomType === 'Triple') {
        freeTriple = Math.min(1, triple);
      } else if (focRoomType === 'Double') {
        freeDbl = Math.min(1, dbl);
      } else {
        freeSingle = Math.min(1, single);
      }
    }

    const payableSingle = Math.max(0, single - freeSingle);
    const payableDbl = Math.max(0, dbl - freeDbl);
    const payableTriple = Math.max(0, triple - freeTriple);

    const singleTotal = payableSingle * singleRate * hotelNights;
    const dblTotal = payableDbl * dblRate * hotelNights;
    const tripleTotal = payableTriple * tripleRate * hotelNights;
    const combinedTotal = singleTotal + dblTotal + tripleTotal;

    return {
      combinedTotal: combinedTotal.toFixed(2),
      freeSingle,
      freeDbl,
      freeTriple,
      payableSingle,
      payableDbl,
      payableTriple,
      singleSubtotal: singleTotal,
      doubleSubtotal: dblTotal,
      tripleSubtotal: tripleTotal,
      focSavings: (freeSingle * singleRate + freeDbl * dblRate + freeTriple * tripleRate) * hotelNights
    };
  };

  const updateAcc = (index, field, value) => {
    setAccommodations(prev => {
      return prev.map((item, i) => {
        if (i !== index) return item;
        const copy = { ...item, [field]: value };
        const { combinedTotal } = computeAccRoomCost(copy, field === 'nights' ? value : undefined);
        copy.total_room_cost = combinedTotal;
        return copy;
      });
    });
  };

  const updateAccCost = (index, costField, rawVal) => {
    setAccommodations(prev => {
      const updated = prev.map((item, i) => {
        if (i !== index) return item;
        const copy = { ...item };
        const cardCurrency = copy.currency_mode || costCurrencyMode;
        const inrField = `_inr_${costField}`;

        if (cardCurrency === 'INR' && currency !== 'INR') {
          copy[inrField] = rawVal;
          const num = parseFloat(rawVal) || 0;
          copy[costField] = rawVal !== '' ? (num / exchangeRate) : 0;
        } else {
          copy[costField] = rawVal !== '' ? (parseFloat(rawVal) || 0) : 0;
          copy[inrField] = rawVal !== '' ? (parseFloat(rawVal) * exchangeRate).toFixed(2) : '';
        }

        const { combinedTotal } = computeAccRoomCost(copy);
        copy.total_room_cost = combinedTotal;
        return copy;
      });
      return updated;
    });
  };

  const getDisplayCost = (acc, costField) => {
    const cardCurrency = acc.currency_mode || costCurrencyMode;
    const inrField = `_inr_${costField}`;
    if (cardCurrency === 'INR' && currency !== 'INR') {
      if (acc[inrField] !== undefined) return acc[inrField];
      const baseVal = parseFloat(acc[costField]) || 0;
      return baseVal > 0 ? (baseVal * exchangeRate).toFixed(2) : '';
    }
    return formatCostValue(acc[costField]);
  };

  // DMC Accommodation Helpers (FOC pax cost waived)
  const updateAccDmc = (index, field, value) => {
    setAccommodations(prev => {
      return prev.map((item, i) => {
        if (i !== index) return item;
        const copy = { ...item, [field]: value };
        const pax = parseInt(copy.pax_count !== undefined ? copy.pax_count : rosterTotalPax) || 0;
        const payablePax = Math.max(0, pax - focCount);
        const rate = parseFloat(copy.cost_per_room_night) || 0;
        copy.total_room_cost = (payablePax * rate).toFixed(2);
        return copy;
      });
    });
  };

  const updateAccDmcRate = (index, rawVal) => {
    setAccommodations(prev => {
      return prev.map((item, i) => {
        if (i !== index) return item;
        const copy = { ...item };
        const cardCurrency = copy.currency_mode || costCurrencyMode;
        const inrField = '_inr_rate';
        if (cardCurrency === 'INR' && currency !== 'INR') {
          copy[inrField] = rawVal;
          const num = parseFloat(rawVal) || 0;
          copy.cost_per_room_night = rawVal !== '' ? (num / exchangeRate) : 0;
        } else {
          copy.cost_per_room_night = rawVal !== '' ? (parseFloat(rawVal) || 0) : 0;
          copy[inrField] = rawVal !== '' ? (parseFloat(rawVal) * exchangeRate).toFixed(2) : '';
        }
        const pax = parseInt(copy.pax_count !== undefined ? copy.pax_count : rosterTotalPax) || 0;
        const payablePax = Math.max(0, pax - focCount);
        const rate = parseFloat(copy.cost_per_room_night) || 0;
        copy.total_room_cost = (payablePax * rate).toFixed(2);
        return copy;
      });
    });
  };

  const getDisplayDmcRate = (acc) => {
    const cardCurrency = acc.currency_mode || costCurrencyMode;
    if (cardCurrency === 'INR' && currency !== 'INR') {
      if (acc._inr_rate !== undefined) return acc._inr_rate;
      const baseVal = parseFloat(acc.cost_per_room_night) || 0;
      return baseVal > 0 ? (baseVal * exchangeRate).toFixed(2) : '';
    }
    return formatCostValue(acc.cost_per_room_night);
  };

  const removeAcc = (index) => {
    setAccommodations(prev => prev.filter((_, i) => i !== index));
  };

  const runRoomAllocationPreview = async () => {
    if (!trip?.id) return;
    const savedAgg = trip?.participants?.allocation_details?.aggregated;
    if (savedAgg) {
      setRoomCalc({ totals: savedAgg });
    }
    setLoadingCalc(true);
    try {
      const res = await api.calculateRooms(trip.id, {
        student_room_type: trip?.participants?.student_room_type || 'Triple',
        girls_room_type: trip?.participants?.girls_room_type || 'Triple',
        boys_room_type: trip?.participants?.boys_room_type || 'Triple',
        faculty_room_type: trip?.participants?.faculty_room_type || 'Double',
        female_faculty_room_type: trip?.participants?.female_faculty_room_type || 'Double',
        male_faculty_room_type: trip?.participants?.male_faculty_room_type || 'Double',
        staff_room_type: trip?.participants?.staff_room_type || 'Single',
        female_staff_room_type: trip?.participants?.female_staff_room_type || 'Single',
        male_staff_room_type: trip?.participants?.male_staff_room_type || 'Single',
      });
      const finalTotals = savedAgg || res?.totals;
      setRoomCalc(res ? { ...res, totals: finalTotals } : { totals: finalTotals });

      // If accommodations has hotels with 0 room counts, auto-populate from PNC
      setAccommodations(prev => {
        if (!prev || prev.length === 0) {
          return [{
            hotel_name: 'Hotel #1',
            nights: Math.max(1, trip?.duration_nights || 1),
            check_in: trip?.basic_info?.travel_start_date || '',
            check_out: trip?.basic_info?.travel_end_date || '',
            student_room_type: trip?.participants?.student_room_type || 'Triple',
            single_rooms_count: finalTotals?.single || 0,
            double_rooms_count: finalTotals?.double || 0,
            triple_rooms_count: finalTotals?.triple || 0,
            single_room_cost: 0,
            double_room_cost: 0,
            triple_room_cost: 0,
            meal_included: false,
            cost_per_room_night: 0,
            total_room_cost: 0,
          }];
        }
        return prev.map(acc => {
          if (!acc.single_rooms_count && !acc.double_rooms_count && !acc.triple_rooms_count && finalTotals) {
            return {
              ...acc,
              single_rooms_count: finalTotals.single || 0,
              double_rooms_count: finalTotals.double || 0,
              triple_rooms_count: finalTotals.triple || 0,
            };
          }
          return acc;
        });
      });
    } catch (err) {
      console.error("Error calculating PNC rooms:", err);
    } finally {
      setLoadingCalc(false);
    }
  };

  const totalCost = accommodations.reduce((sum, a) => sum + (parseFloat(a.total_room_cost) || 0), 0);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const cleanAccommodations = accommodations.map(acc => {
        const copy = { ...acc };
        delete copy._inr_single_room_cost;
        delete copy._inr_double_room_cost;
        delete copy._inr_triple_room_cost;
        delete copy._inr_rate;
        delete copy.currency_mode;
        delete copy.pax_count;
        return {
          ...copy,
          hotel_name: (copy.hotel_name || 'Hotel').trim() || 'Hotel',
          nights: Math.max(0, parseInt(copy.nights) || 0),
          single_rooms_count: Math.max(0, parseInt(copy.single_rooms_count) || 0),
          double_rooms_count: Math.max(0, parseInt(copy.double_rooms_count) || 0),
          triple_rooms_count: Math.max(0, parseInt(copy.triple_rooms_count) || 0),
          quad_rooms_count: Math.max(0, parseInt(copy.quad_rooms_count) || 0),
          cost_per_room_night: parseFloat(copy.cost_per_room_night) || 0,
          single_room_cost: parseFloat(copy.single_room_cost) || 0,
          double_room_cost: parseFloat(copy.double_room_cost) || 0,
          triple_room_cost: parseFloat(copy.triple_room_cost) || 0,
          total_room_cost: parseFloat(copy.total_room_cost) || 0,
          meal_included: Boolean(copy.meal_included),
        };
      });
      if (onSave) await onSave(cleanAccommodations);
      if (onNext) onNext();
    } catch (err) {
      console.error("Save error:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-[#EEE9DF] p-5 sm:p-6 shadow-xs space-y-3.5">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <div className="inline-block px-3.5 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] font-semibold text-xs tracking-wide uppercase">
            {isDmc ? 'Step 3: DMC Accommodation (Fixed Rate / Pax)' : 'Step 3: Accommodation & PNC Room Allocation'}
          </div>
        </div>
        <div className="flex items-center space-x-2.5">
          {currency !== 'INR' && (
            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs">
              <span className="text-[10px] font-bold text-slate-500 uppercase px-2">Cost In:</span>
              <button
                type="button"
                onClick={() => handleGlobalCurrencyChange(currency)}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                  costCurrencyMode === currency
                    ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {currency} ({currencySymbol})
              </button>
              <button
                type="button"
                onClick={() => handleGlobalCurrencyChange('INR')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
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

      {/* DMC or PNC Requirement & Nights Tally Bar */}
      {isDmc ? (
        <div className="flex flex-wrap items-center justify-between bg-amber-50/70 px-3.5 py-2.5 rounded-xl border border-amber-200 text-xs gap-2">
          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] font-bold text-xs uppercase tracking-wide border border-amber-300">
              DMC Mode Active
            </span>
            <span className="font-semibold text-slate-800">
              Accommodation is calculated per person {focCount > 0 ? `(${Math.max(0, rosterTotalPax - focCount)} Paying Pax · ${focCount} FOC Free)` : `for all ${rosterTotalPax} passengers`}.
            </span>
          </div>
          <div className="flex items-center space-x-2 text-slate-700">
            <span>Roster: {rosterTotalPax} Pax</span>
            {focCount > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-emerald-100 border border-emerald-300 font-bold text-emerald-800 text-xs">
                {focCount} FOC Free
              </span>
            )}
            <span className="px-2.5 py-0.5 rounded-md bg-amber-200/80 border border-amber-300 font-bold text-slate-900 text-xs">
              {Math.max(0, rosterTotalPax - focCount)} Payable Pax
            </span>
          </div>
        </div>
      ) : (
        /* Streamlined Tour PNC Requirement & Nights Tally Bar (Consolidated clean strip) */
        <div className="flex flex-wrap items-center justify-between bg-amber-50/70 px-3.5 py-2 rounded-xl border border-amber-200 text-xs gap-2">
          {/* Left: PNC Room Requirement from Participants Tab */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center space-x-1.5 font-bold text-amber-900">
              <Bed className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>PNC Room Requirement:</span>
            </div>
            {roomCalc && (
              <div className="flex flex-wrap items-center gap-2 text-slate-700 font-medium">
                <span className="text-slate-800 text-xs">
                  Single: <strong className="font-bold text-slate-900">{roomCalc.totals?.single || 0}</strong>
                </span>
                <span className="h-3.5 w-px bg-amber-300 inline-block"></span>
                <span className="text-slate-800 text-xs">
                  Double: <strong className="font-bold text-slate-900">{roomCalc.totals?.double || 0}</strong>
                </span>
                <span className="h-3.5 w-px bg-amber-300 inline-block"></span>
                <span className="text-slate-800 text-xs">
                  Triple: <strong className="font-bold text-slate-900">{roomCalc.totals?.triple || 0}</strong>
                </span>
                <span className="h-3.5 w-px bg-amber-300 inline-block"></span>
                <span className="px-2.5 py-0.5 rounded-md bg-amber-100 border border-amber-300 font-bold text-[#92400E] text-xs">
                  Total: {roomCalc.totals?.total_rooms || 0} Rooms
                </span>
                {focCount > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-100 border border-emerald-300 font-bold text-emerald-800 text-xs">
                    ★ 1 Free {focRoomType} Room (FOC Applied)
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Right: Hotel Nights Tally & Sync Status */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center space-x-1">
              <Moon className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span className="font-bold text-slate-700">
                {tripNights}N ({tripDays}D):
              </span>
            </div>
            {accommodations.map((acc, i) => (
              <React.Fragment key={i}>
                <span className="font-bold text-amber-900 text-xs">
                  {acc.hotel_name || `H#${i + 1}`}: {acc.nights !== undefined && acc.nights !== '' ? acc.nights : 0}N
                </span>
                <span className="h-3.5 w-px bg-amber-300 inline-block"></span>
              </React.Fragment>
            ))}
            {isSynchronized ? (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] border border-emerald-300">
                ✓ Synchronized
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px] border border-amber-300">
                ⚠ Unsynchronized ({totalHotelNights}/{tripNights}N)
              </span>
            )}
          </div>
        </div>
      )}

      {/* Unsynchronized Alert Banner (Only for Non-DMC room planning) */}
      {!isDmc && !isSynchronized && accommodations.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 shadow-2xs">
          <div className="flex items-center space-x-2">
            <span className="font-bold text-amber-800">⚠ Allocation Alert:</span>
            <span>
              Combined hotel nights ({totalHotelNights}N) {totalHotelNights < tripNights ? `is less than` : `exceeds`} the trip duration ({tripNights}N calculated from travel dates).
            </span>
          </div>
          <span className="font-bold text-amber-800 bg-amber-100/80 px-2.5 py-0.5 rounded-lg border border-amber-300/80">
            {tripNights - totalHotelNights > 0 ? `${tripNights - totalHotelNights}N Remaining to Allocate` : `${totalHotelNights - tripNights}N Excess`}
          </span>
        </div>
      )}

      {/* Accommodations List */}
      <div className="space-y-3 mb-7">
        {accommodations.length === 0 ? (
          <div className="relative text-center py-8 px-4 border-2 border-dashed border-slate-200 rounded-2xl bg-white/60 text-slate-500 text-sm flex flex-col items-center justify-center space-y-3">
            <span>No hotels added yet. Click below to add your first hotel.</span>
            <button
              type="button"
              onClick={addAccommodation}
              className="flex items-center space-x-2 px-5 py-2.5 rounded-2xl bg-[#FEF08A] hover:bg-[#FACC15] text-[#854D0E] font-bold text-xs shadow-2xs border border-[#FDE68A] transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#854D0E]" />
              <span>Add Hotel</span>
            </button>
            <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 z-20">
              <button
                type="button"
                onClick={addAccommodation}
                title="Add Hotel"
                className="w-10 h-10 rounded-full bg-white hover:bg-amber-50/60 border-2 border-[#EAB308] hover:border-[#CA8A04] text-[#EAB308] hover:text-[#CA8A04] shadow-xs flex items-center justify-center transition-all hover:scale-110 cursor-pointer"
              >
                <Plus className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>
          </div>
        ) : (
          accommodations.map((acc, idx) => {
            const hotelNights = parseInt(acc.nights) || 1;

            const singleCount = parseInt(acc.single_rooms_count) || 0;
            const doubleCount = parseInt(acc.double_rooms_count) || 0;
            const tripleCount = parseInt(acc.triple_rooms_count) || 0;
            const totalRooms = singleCount + doubleCount + tripleCount;

            const singleRate = parseFloat(acc.single_room_cost) || 0;
            const doubleRate = parseFloat(acc.double_room_cost) || 0;
            const tripleRate = parseFloat(acc.triple_room_cost) || 0;

            const {
              combinedTotal,
              freeSingle,
              freeDbl,
              freeTriple,
              payableSingle,
              payableDbl,
              payableTriple,
              singleSubtotal,
              doubleSubtotal,
              tripleSubtotal,
              focSavings
            } = computeAccRoomCost(acc);
            const hotelTotal = parseFloat(combinedTotal);

            const cardCurrency = acc.currency_mode || costCurrencyMode;
            const isCardInr = cardCurrency === 'INR' && currency !== 'INR';
            const cardActiveSymbol = cardCurrency === 'INR' ? '₹' : currencySymbol;

            return (
              <div key={idx} className="p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 bg-white space-y-2.5 shadow-2xs relative">
                
                {/* Header Row: Hotel Name, Currency Selector, Nights, Meal Included, and Delete button inline */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      value={acc.hotel_name !== undefined ? acc.hotel_name : ''}
                      onChange={(e) => updateAcc(idx, 'hotel_name', e.target.value)}
                      placeholder={`Hotel #${idx + 1}`}
                      className="font-bold text-slate-900 text-sm bg-transparent border-b border-slate-300 hover:border-slate-400 focus:border-amber-500 focus:outline-none pb-0.5 w-36 sm:w-44 transition-colors cursor-text"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {/* Per-hotel Currency Selector */}
                    {currency !== 'INR' && (
                      <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs">
                        <button
                          type="button"
                          onClick={() => updateAccCurrency(idx, currency)}
                          className={`px-2.5 py-1 rounded-lg font-bold transition-all text-xs cursor-pointer ${
                            cardCurrency === currency
                              ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          {currency} ({currencySymbol})
                        </button>
                        <button
                          type="button"
                          onClick={() => updateAccCurrency(idx, 'INR')}
                          className={`px-2.5 py-1 rounded-lg font-bold transition-all text-xs cursor-pointer ${
                            cardCurrency === 'INR'
                              ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          INR (₹)
                        </button>
                      </div>
                    )}

                    {/* Number of Nights */}
                    <div className="flex items-center space-x-1.5">
                      <Moon className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-xs font-semibold text-slate-400">Nights:</span>
                      <input
                        type="number"
                        min="0"
                        placeholder="00.00"
                        value={acc.nights !== undefined ? acc.nights : ''}
                        onChange={(e) => updateAcc(idx, 'nights', e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value) || 0))}
                        className="w-14 px-2 py-1 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 text-center bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                      />
                    </div>

                    {/* Meal Included Toggle */}
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-semibold text-slate-600 flex items-center space-x-1">
                        <Utensils className="w-3.5 h-3.5 text-amber-700" />
                        <span>Meal</span>
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={Boolean(acc.meal_included)}
                        onClick={() => updateAcc(idx, 'meal_included', !acc.meal_included)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#FACC15] ${
                          acc.meal_included ? 'bg-[#FACC15]' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                            acc.meal_included ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    {/* Remove button */}
                    <button
                      type="button"
                      onClick={() => removeAcc(idx)}
                      className="text-slate-400 hover:text-red-500 transition-all p-1 cursor-pointer"
                      title="Remove Hotel"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Individual Room Costs & Room Counts: Single, Double, Triple (OR DMC Layout) */}
                {isDmc ? (
                  /* DMC Hotel Card: Hotel name, Pax count, Amount per pax */
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                      
                      {/* 1. Pax Count */}
                      <div className="sm:col-span-4">
                        <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                          Pax Count {focCount > 0 ? `(${Math.max(0, (parseInt(acc.pax_count !== undefined && acc.pax_count !== '' ? acc.pax_count : rosterTotalPax) || 0) - focCount)} Paying · ${focCount} Free)` : '(All Passengers)'}
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="1"
                            placeholder="00.00"
                            value={acc.pax_count !== undefined && acc.pax_count !== '' ? acc.pax_count : rosterTotalPax}
                            onChange={(e) => updateAccDmc(idx, 'pax_count', e.target.value === '' ? '' : Math.max(1, parseInt(e.target.value) || 1))}
                            className="w-full px-3 py-2 rounded-2xl border border-slate-200 text-sm font-bold text-slate-800 bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                          />
                          <span className="absolute right-3 top-2.5 text-xs font-semibold text-slate-400 select-none">
                            Pax
                          </span>
                        </div>
                      </div>

                      {/* 2. Amount Per Pax */}
                      <div className="sm:col-span-4">
                        <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                          Amount Per Pax ({cardActiveSymbol})
                        </label>
                        <div className="relative">
                          <span className="absolute left-3 top-2.5 text-slate-400 font-medium text-xs select-none">
                            {cardActiveSymbol}
                          </span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="00.00"
                            value={getDisplayDmcRate(acc)}
                            onChange={(e) => updateAccDmcRate(idx, e.target.value)}
                            className="w-full pl-7 pr-3 py-2 rounded-2xl border border-slate-200 text-sm font-bold text-slate-800 bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                          />
                        </div>
                        {currency !== 'INR' && (
                          <div className="text-[10px] text-slate-400 font-medium mt-1">
                            {cardCurrency === 'INR' ? (
                              parseFloat(acc._inr_rate || 0) > 0 ? (
                                `≈ ${currencySymbol}${(parseFloat(acc.cost_per_room_night) || 0).toFixed(2)}`
                              ) : null
                            ) : (
                              parseFloat(acc.cost_per_room_night || 0) > 0 ? (
                                `≈ ₹${(parseFloat(acc.cost_per_room_night) * exchangeRate).toFixed(2)}`
                              ) : null
                            )}
                          </div>
                        )}
                      </div>

                      {/* 3. Total Hotel Cost */}
                      <div className="sm:col-span-4 text-right flex flex-col items-end justify-center">
                        <span className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                          Total Hotel Cost
                        </span>
                        <div className="font-black text-slate-900 text-base sm:text-lg whitespace-nowrap">
                          {cardActiveSymbol}{(cardCurrency === 'INR' && currency !== 'INR' ? (parseFloat(acc.total_room_cost || 0) * exchangeRate) : (parseFloat(acc.total_room_cost || 0))).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        {currency !== 'INR' && (
                          <div className="text-[10px] text-slate-400 font-normal whitespace-nowrap">
                            {cardCurrency === 'INR'
                              ? `${currencySymbol}${parseFloat(acc.total_room_cost || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                              : `₹${(parseFloat(acc.total_room_cost || 0) * exchangeRate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                          </div>
                        )}
                      </div>

                    </div>

                    {/* Formula Note */}
                    <div className="bg-amber-50/50 px-3.5 py-1.5 rounded-xl text-xs text-amber-900 font-medium flex items-center justify-between border border-amber-100">
                      <span>
                        <strong className="font-bold">DMC Formula:</strong> {Math.max(0, (parseInt(acc.pax_count !== undefined && acc.pax_count !== '' ? acc.pax_count : rosterTotalPax) || 0) - focCount)} Paying Pax {focCount > 0 ? `(${focCount} FOC waived) ` : ''}× {cardActiveSymbol}{(cardCurrency === 'INR' && currency !== 'INR' ? (parseFloat(acc.cost_per_room_night || 0) * exchangeRate) : (parseFloat(acc.cost_per_room_night) || 0)).toFixed(2)}/Pax = {cardActiveSymbol}{(cardCurrency === 'INR' && currency !== 'INR' ? (parseFloat(acc.total_room_cost || 0) * exchangeRate) : (parseFloat(acc.total_room_cost || 0))).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wide">
                        {focCount > 0 ? `${focCount} Pax Cost Waived` : 'All Passengers Covered'}
                      </span>
                    </div>

                  </div>
                ) : (
                <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
                  <div className="grid grid-cols-12 text-xs font-semibold text-slate-400 px-4 py-2 border-b border-slate-100 bg-slate-50/50">
                    <div className="col-span-3">Room Type</div>
                    <div className="col-span-3 text-center">Number of Rooms</div>
                    <div className="col-span-3 text-center">Cost Per Room / Night ({cardActiveSymbol})</div>
                    <div className="col-span-3 text-right">Subtotal ({hotelNights} Night{hotelNights !== 1 ? 's' : ''})</div>
                  </div>

                  <div className="divide-y divide-slate-100">
                    
                    {/* 1. Single Room */}
                    <div className="grid grid-cols-12 py-3 px-4 items-center gap-2">
                      <div className="col-span-3 font-semibold text-slate-800 text-sm flex items-center space-x-2">
                        <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                        <span>Single Room</span>
                        {freeSingle > 0 && (
                          <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-bold">
                            {freeSingle === 1 ? '1 Free FOC' : `${freeSingle} Free FOC`}
                          </span>
                        )}
                      </div>
                      <div className="col-span-3 flex justify-center">
                        <input
                          type="number"
                          min="0"
                          placeholder="00.00"
                          value={acc.single_rooms_count !== undefined && acc.single_rooms_count !== null && acc.single_rooms_count !== 0 && acc.single_rooms_count !== '' ? acc.single_rooms_count : ''}
                          onChange={(e) => updateAcc(idx, 'single_rooms_count', e.target.value)}
                          className="w-24 text-center px-3 py-2 rounded-2xl border border-slate-200 text-sm font-bold text-slate-800 bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                        />
                      </div>
                      <div className="col-span-3 flex flex-col items-center">
                        <div className="relative w-36">
                          <span className="absolute left-3 top-2.5 text-slate-400 font-medium text-xs select-none">{cardActiveSymbol}</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="00.00"
                            value={getDisplayCost(acc, 'single_room_cost')}
                            onChange={(e) => updateAccCost(idx, 'single_room_cost', e.target.value)}
                            className="w-full pl-7 pr-3 py-2 rounded-2xl border border-slate-200 text-sm font-bold text-slate-800 bg-white text-right placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                          />
                        </div>
                        {currency !== 'INR' && (
                          <div className="text-[10px] text-slate-400 font-medium text-right w-36 mt-0.5">
                            {cardCurrency === 'INR' ? (
                              parseFloat(acc._inr_single_room_cost || 0) > 0 ? (
                                `≈ ${currencySymbol}${(parseFloat(acc.single_room_cost) || 0).toFixed(2)}`
                              ) : null
                            ) : (
                              parseFloat(acc.single_room_cost || 0) > 0 ? (
                                `≈ ₹${(parseFloat(acc.single_room_cost) * exchangeRate).toFixed(2)}`
                              ) : null
                            )}
                          </div>
                        )}
                      </div>
                      <div className="col-span-3 text-right">
                        <div className="font-black text-slate-900 text-base whitespace-nowrap">
                          {cardActiveSymbol}{(cardCurrency === 'INR' && currency !== 'INR' ? singleSubtotal * exchangeRate : singleSubtotal).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        {currency !== 'INR' && (
                          <div className="text-[10px] text-slate-400 font-normal whitespace-nowrap">
                            {cardCurrency === 'INR'
                              ? `${currencySymbol}${singleSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                              : `₹${(singleSubtotal * exchangeRate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 2. Double Room */}
                    <div className="grid grid-cols-12 py-3 px-4 items-center gap-2">
                      <div className="col-span-3 font-semibold text-slate-800 text-sm flex items-center space-x-2">
                        <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                        <span>Double Room</span>
                        {freeDbl > 0 && (
                          <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-bold">
                            {freeDbl === 1 ? '1 Free FOC' : (freeDbl === 0.5 ? '1 Bed Free FOC' : `${freeDbl} Free FOC`)}
                          </span>
                        )}
                      </div>
                      <div className="col-span-3 flex justify-center">
                        <input
                          type="number"
                          min="0"
                          placeholder="00.00"
                          value={acc.double_rooms_count !== undefined && acc.double_rooms_count !== null && acc.double_rooms_count !== 0 && acc.double_rooms_count !== '' ? acc.double_rooms_count : ''}
                          onChange={(e) => updateAcc(idx, 'double_rooms_count', e.target.value)}
                          className="w-24 text-center px-3 py-2 rounded-2xl border border-slate-200 text-sm font-bold text-slate-800 bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                        />
                      </div>
                      <div className="col-span-3 flex flex-col items-center">
                        <div className="relative w-36">
                          <span className="absolute left-3 top-2.5 text-slate-400 font-medium text-xs select-none">{cardActiveSymbol}</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="00.00"
                            value={getDisplayCost(acc, 'double_room_cost')}
                            onChange={(e) => updateAccCost(idx, 'double_room_cost', e.target.value)}
                            className="w-full pl-7 pr-3 py-2 rounded-2xl border border-slate-200 text-sm font-bold text-slate-800 bg-white text-right placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                          />
                        </div>
                        {currency !== 'INR' && (
                          <div className="text-[10px] text-slate-400 font-medium text-right w-36 mt-0.5">
                            {cardCurrency === 'INR' ? (
                              parseFloat(acc._inr_double_room_cost || 0) > 0 ? (
                                `≈ ${currencySymbol}${(parseFloat(acc.double_room_cost) || 0).toFixed(2)}`
                              ) : null
                            ) : (
                              parseFloat(acc.double_room_cost || 0) > 0 ? (
                                `≈ ₹${(parseFloat(acc.double_room_cost) * exchangeRate).toFixed(2)}`
                              ) : null
                            )}
                          </div>
                        )}
                      </div>
                      <div className="col-span-3 text-right">
                        <div className="font-black text-slate-900 text-base whitespace-nowrap">
                          {cardActiveSymbol}{(cardCurrency === 'INR' && currency !== 'INR' ? doubleSubtotal * exchangeRate : doubleSubtotal).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        {currency !== 'INR' && (
                          <div className="text-[10px] text-slate-400 font-normal whitespace-nowrap">
                            {cardCurrency === 'INR'
                              ? `${currencySymbol}${doubleSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                              : `₹${(doubleSubtotal * exchangeRate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 3. Triple Room */}
                    <div className="grid grid-cols-12 py-3 px-4 items-center gap-2">
                      <div className="col-span-3 font-semibold text-slate-800 text-sm flex items-center space-x-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                        <span>Triple Room</span>
                        {freeTriple > 0 && (
                          <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-bold">
                            1 Free FOC
                          </span>
                        )}
                      </div>
                      <div className="col-span-3 flex justify-center">
                        <input
                          type="number"
                          min="0"
                          placeholder="00.00"
                          value={acc.triple_rooms_count !== undefined && acc.triple_rooms_count !== null && acc.triple_rooms_count !== 0 && acc.triple_rooms_count !== '' ? acc.triple_rooms_count : ''}
                          onChange={(e) => updateAcc(idx, 'triple_rooms_count', e.target.value)}
                          className="w-24 text-center px-3 py-2 rounded-2xl border border-slate-200 text-sm font-bold text-slate-800 bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                        />
                      </div>
                      <div className="col-span-3 flex flex-col items-center">
                        <div className="relative w-36">
                          <span className="absolute left-3 top-2.5 text-slate-400 font-medium text-xs select-none">{cardActiveSymbol}</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="00.00"
                            value={getDisplayCost(acc, 'triple_room_cost')}
                            onChange={(e) => updateAccCost(idx, 'triple_room_cost', e.target.value)}
                            className="w-full pl-7 pr-3 py-2 rounded-2xl border border-slate-200 text-sm font-bold text-slate-800 bg-white text-right placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                          />
                        </div>
                        {currency !== 'INR' && (
                          <div className="text-[10px] text-slate-400 font-medium text-right w-36 mt-0.5">
                            {cardCurrency === 'INR' ? (
                              parseFloat(acc._inr_triple_room_cost || 0) > 0 ? (
                                `≈ ${currencySymbol}${(parseFloat(acc.triple_room_cost) || 0).toFixed(2)}`
                              ) : null
                            ) : (
                              parseFloat(acc.triple_room_cost || 0) > 0 ? (
                                `≈ ₹${(parseFloat(acc.triple_room_cost) * exchangeRate).toFixed(2)}`
                              ) : null
                            )}
                          </div>
                        )}
                      </div>
                      <div className="col-span-3 text-right">
                        <div className="font-black text-slate-900 text-base whitespace-nowrap">
                          {cardActiveSymbol}{(cardCurrency === 'INR' && currency !== 'INR' ? tripleSubtotal * exchangeRate : tripleSubtotal).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        {currency !== 'INR' && (
                          <div className="text-[10px] text-slate-400 font-normal whitespace-nowrap">
                            {cardCurrency === 'INR'
                              ? `${currencySymbol}${tripleSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                              : `₹${(tripleSubtotal * exchangeRate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Hotel Totals Row */}
                    <div className="grid grid-cols-12 py-3 px-4 bg-amber-50/70 items-center border-t border-amber-200">
                      <div className="col-span-3 text-[#92400E] font-bold text-xs uppercase">
                        Total for {acc.hotel_name || `Hotel #${idx + 1}`}:
                      </div>
                      <div className="col-span-3 text-center text-slate-800 font-bold text-sm">
                        <span>{totalRooms} Rooms Total</span>
                        {focSavings > 0 && (
                          <span className="block text-[11px] text-emerald-800 font-bold mt-0.5">
                            FOC Saved: -{cardActiveSymbol}{(focSavings * (cardCurrency === 'INR' && currency !== 'INR' ? exchangeRate : 1)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (1 Free {focRoomType})
                          </span>
                        )}
                      </div>
                      <div className="col-span-3 text-center text-amber-800 font-semibold text-sm">
                        {hotelNights} Night{hotelNights !== 1 ? 's' : ''}
                      </div>
                      <div className="col-span-3 text-right">
                        <div className="text-slate-900 font-black text-base whitespace-nowrap">
                          {cardActiveSymbol}{(cardCurrency === 'INR' && currency !== 'INR' ? hotelTotal * exchangeRate : hotelTotal).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        {currency !== 'INR' && (
                          <div className="text-[10px] text-amber-700/80 font-normal whitespace-nowrap">
                            {cardCurrency === 'INR'
                              ? `${currencySymbol}${hotelTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                              : `₹${(hotelTotal * exchangeRate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                          </div>
                        )}
                      </div>
                    </div>

                  </div>
                </div>
                )}

                {/* Plus button inside a circle half on the bottom line of the added card */}
                {idx === accommodations.length - 1 && (
                  <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 z-20">
                    <button
                      type="button"
                      onClick={addAccommodation}
                      title="Add Hotel"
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

      {/* Summary Footer */}
      <div className="bg-[#FFFBEB] p-5 rounded-2xl border border-[#FDE68A] flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-base font-bold text-slate-800">
            Total Accommodations Cost across All Hotels ({totalHotelNights} Night{totalHotelNights !== 1 ? 's' : ''}):
          </span>
        </div>
        <div className="text-right">
          <span className="text-2xl font-black text-slate-900">
            {activeSymbol} {(costCurrencyMode === 'INR' && currency !== 'INR' ? totalCost * exchangeRate : totalCost).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          {currency !== 'INR' && (
            <span className="ml-2 text-xs font-semibold text-slate-400">
              ({costCurrencyMode === 'INR'
                ? `${currency} ${currencySymbol} ${totalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                : `₹ ${(totalCost * exchangeRate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`})
            </span>
          )}
        </div>
      </div>

      {/* Detailed Accommodation Cost Calculation Summary Table */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 space-y-3 shadow-2xs">
        <div className="border-b border-slate-100 pb-2.5">
          <h4 className="font-bold text-slate-900 text-sm tracking-tight uppercase flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            <span>Accommodation Cost Calculation Summary Table</span>
          </h4>
        </div>

        {accommodations.length === 0 ? (
          <div className="text-center py-3 text-slate-400 text-xs font-medium">
            No hotel room costs configured yet. Enter room rates above to generate the cost calculation breakdown.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase text-[11px]">
                  <th className="py-2.5 px-3">Hotel Name</th>
                  <th className="py-2.5 px-3">Room Type</th>
                  <th className="py-2.5 px-3 text-center">Number of Rooms</th>
                  <th className="py-2.5 px-3 text-center">Nights</th>
                  <th className="py-2.5 px-3 text-right">Cost Per Room / Night ({activeSymbol})</th>
                  <th className="py-2.5 px-3 text-right">Subtotal ({activeSymbol})</th>
                  <th className="py-2.5 px-3 text-right">% of Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {isDmc ? (
                  accommodations.map((acc, hIdx) => {
                    const hotelName = acc.hotel_name || `Hotel #${hIdx + 1}`;
                    const pax = parseInt(acc.pax_count !== undefined && acc.pax_count !== '' ? acc.pax_count : rosterTotalPax) || 0;
                    const payablePax = Math.max(0, pax - focCount);
                    const rate = parseFloat(acc.cost_per_room_night) || 0;
                    const subtotal = payablePax * rate;
                    const pct = totalCost > 0 ? ((subtotal / totalCost) * 100).toFixed(1) : '0.0';
                    const displayRate = costCurrencyMode === 'INR' && currency !== 'INR' ? rate * exchangeRate : rate;
                    const displaySubtotal = costCurrencyMode === 'INR' && currency !== 'INR' ? subtotal * exchangeRate : subtotal;

                    return (
                      <tr key={`dmc-${hIdx}`} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-3 font-bold text-slate-900">{hotelName}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-700">DMC Package ({pax} Pax{focCount > 0 ? ` · ${focCount} FOC` : ''})</td>
                        <td className="py-2.5 px-3 text-center font-bold text-slate-800">{payablePax} Payable Pax</td>
                        <td className="py-2.5 px-3 text-center font-semibold text-amber-800">{acc.nights || 1} Nights</td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-800">
                          {activeSymbol}{displayRate.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-2.5 px-3 text-right font-black text-slate-900">
                          {activeSymbol}{displaySubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-500 font-semibold">{pct}%</td>
                      </tr>
                    );
                  })
                ) : (
                  accommodations.flatMap((acc, hIdx) => {
                    const hotelName = acc.hotel_name || `Hotel #${hIdx + 1}`;
                    const nights = parseInt(acc.nights) || 1;
                    return [
                      { type: 'Single Room', count: parseInt(acc.single_rooms_count) || 0, rate: parseFloat(acc.single_room_cost) || 0 },
                      { type: 'Double Room', count: parseInt(acc.double_rooms_count) || 0, rate: parseFloat(acc.double_room_cost) || 0 },
                      { type: 'Triple Room', count: parseInt(acc.triple_rooms_count) || 0, rate: parseFloat(acc.triple_room_cost) || 0 }
                    ]
                      .filter(r => r.count > 0 || r.rate > 0)
                      .map((item, idx) => {
                        const subtotal = item.count * item.rate * nights;
                        const pct = totalCost > 0 ? ((subtotal / totalCost) * 100).toFixed(1) : '0.0';
                        const displayRate = costCurrencyMode === 'INR' && currency !== 'INR' ? item.rate * exchangeRate : item.rate;
                        const displaySubtotal = costCurrencyMode === 'INR' && currency !== 'INR' ? subtotal * exchangeRate : subtotal;

                        return (
                          <tr key={`${hIdx}-${idx}`} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-2.5 px-3 font-bold text-slate-900">{hotelName}</td>
                            <td className="py-2.5 px-3 font-semibold text-slate-700">{item.type}</td>
                            <td className="py-2.5 px-3 text-center font-bold text-slate-800">{item.count} Rooms</td>
                            <td className="py-2.5 px-3 text-center font-semibold text-amber-800">{nights} Nights</td>
                            <td className="py-2.5 px-3 text-right font-bold text-slate-800">
                              {activeSymbol}{displayRate.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="py-2.5 px-3 text-right font-black text-slate-900">
                              {activeSymbol}{displaySubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="py-2.5 px-3 text-right text-slate-500 font-semibold">{pct}%</td>
                          </tr>
                        );
                      });
                  })
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 font-black text-slate-900 bg-slate-50/80">
                  <td colSpan="2" className="py-3 px-3 uppercase tracking-wider text-xs">
                    Grand Total Accommodation Cost
                  </td>
                  <td className="py-3 px-3 text-center text-sm font-bold text-slate-800">
                    {isDmc ? `${Math.max(0, rosterTotalPax - focCount)} Paying Pax` : `${accommodations.reduce((sum, acc) => sum + (parseInt(acc.single_rooms_count) || 0) + (parseInt(acc.double_rooms_count) || 0) + (parseInt(acc.triple_rooms_count) || 0), 0)} Rooms`}
                  </td>
                  <td className="py-3 px-3 text-center text-xs text-amber-800 font-bold">
                    {totalHotelNights} Nights
                  </td>
                  <td className="py-3 px-3"></td>
                  <td className="py-3 px-3 text-right text-base text-[#92400E]">
                    {activeSymbol}{(costCurrencyMode === 'INR' && currency !== 'INR' ? totalCost * exchangeRate : totalCost).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
          <span>Back to Participants</span>
        </button>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex items-center space-x-2 px-6 py-2.5 rounded-2xl bg-[#FACC15] hover:bg-[#EAB308] text-[#854D0E] font-bold text-sm shadow-sm transition-all cursor-pointer"
        >
          <span>{isSubmitting ? 'Saving...' : 'Save & Proceed to Travel'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

    </form>
  );
}
