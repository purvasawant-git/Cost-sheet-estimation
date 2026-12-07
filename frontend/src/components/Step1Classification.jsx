import React, { useState, useEffect } from 'react';
import { ArrowRight, MapPin, Calendar, Clock, DollarSign, Check } from 'lucide-react';
import { getCurrencySymbol } from '../utils/currencies';
import CurrencySearchSelect from './CurrencySearchSelect';

export default function Step1Classification({ trip, categories, types, onUpdate, onNext }) {
  const parseIsoUtc = (dateStr) => {
    if (!dateStr || typeof dateStr !== 'string') return null;
    const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;
    const utc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return isNaN(utc) ? null : utc;
  };

  const computeNightsFromDates = (startDate, endDate, fallbackNights = 0) => {
    const startUtc = parseIsoUtc(startDate);
    const endUtc = parseIsoUtc(endDate);
    if (startUtc === null || endUtc === null) return fallbackNights;
    const diffDays = Math.round((endUtc - startUtc) / (1000 * 3600 * 24));
    return diffDays >= 0 ? diffDays : 0;
  };

  const initialStartDate = trip?.basic_info?.travel_start_date || '';
  const initialEndDate = trip?.basic_info?.travel_end_date || '';
  const initialNights = computeNightsFromDates(
    initialStartDate, 
    initialEndDate, 
    trip?.duration_nights !== undefined && trip?.duration_nights !== null ? trip.duration_nights : 0
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    trip_name: trip?.trip_name || '',
    category_id: trip?.category_id || categories?.[0]?.id || 2,
    type_id: trip?.type_id || types?.[0]?.id || 1,
    is_dmc: trip?.is_dmc || false,
    duration_nights: initialNights,
    duration_days: initialNights + 1,
    origin_city: trip?.basic_info?.origin_city || '',
    primary_destination: trip?.basic_info?.primary_destination || '',
    travel_start_date: initialStartDate,
    travel_end_date: initialEndDate,
    currency: trip?.basic_info?.currency || 'INR',
    exchange_rate: trip?.basic_info?.exchange_rate || 1.0,
  });

  // Sync state when trip prop changes
  useEffect(() => {
    if (trip) {
      const sDate = trip.basic_info?.travel_start_date || '';
      const eDate = trip.basic_info?.travel_end_date || '';
      const nights = computeNightsFromDates(
        sDate, 
        eDate, 
        trip.duration_nights !== undefined && trip.duration_nights !== null ? trip.duration_nights : 0
      );
      setFormData(prev => ({
        ...prev,
        trip_name: trip.trip_name || prev.trip_name,
        category_id: trip.category_id || prev.category_id,
        type_id: trip.type_id || prev.type_id,
        is_dmc: trip.is_dmc !== undefined ? trip.is_dmc : prev.is_dmc,
        duration_nights: nights,
        duration_days: nights + 1,
        origin_city: trip.basic_info?.origin_city || prev.origin_city,
        primary_destination: trip.basic_info?.primary_destination || prev.primary_destination,
        travel_start_date: sDate,
        travel_end_date: eDate,
        currency: trip.basic_info?.currency || prev.currency,
        exchange_rate: trip.basic_info?.exchange_rate || prev.exchange_rate,
      }));
    }
  }, [trip]);

  const handleDateChange = (field, value) => {
    setFormData(prev => {
      const updated = { ...prev, [field]: value };
      const startDate = field === 'travel_start_date' ? value : updated.travel_start_date;
      const endDate = field === 'travel_end_date' ? value : updated.travel_end_date;
      const calculatedNights = computeNightsFromDates(startDate, endDate, updated.duration_nights);
      updated.duration_nights = calculatedNights;
      updated.duration_days = calculatedNights + 1;
      return updated;
    });
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const hasBothDates = parseIsoUtc(formData.travel_start_date) !== null && parseIsoUtc(formData.travel_end_date) !== null;
  const dateRangeInvalid = hasBothDates && parseIsoUtc(formData.travel_end_date) < parseIsoUtc(formData.travel_start_date);

  const handleManualDurationChange = (field, rawVal) => {
    if (hasBothDates) return;
    if (rawVal === '') {
      setFormData(prev => ({ ...prev, duration_nights: '', duration_days: '' }));
      return;
    }
    const parsed = Math.max(0, parseInt(rawVal, 10) || 0);
    if (field === 'duration_nights') {
      setFormData(prev => ({ ...prev, duration_nights: parsed, duration_days: parsed + 1 }));
    } else {
      const days = Math.max(1, parsed);
      setFormData(prev => ({ ...prev, duration_nights: days - 1, duration_days: days }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const safeNights = Math.max(0, parseInt(formData.duration_nights) || 0);
      const safeExchangeRate = parseFloat(formData.exchange_rate) || 1.0;
      if (onUpdate) {
        await onUpdate({
          trip_name: formData.trip_name,
          category_id: parseInt(formData.category_id) || 2,
          type_id: parseInt(formData.type_id) || 1,
          is_dmc: Boolean(formData.is_dmc),
          duration_nights: safeNights,
          duration_days: safeNights + 1,
          basic_info: {
            origin_city: formData.origin_city,
            primary_destination: formData.primary_destination,
            travel_start_date: formData.travel_start_date,
            travel_end_date: formData.travel_end_date,
            currency: formData.currency || 'INR',
            exchange_rate: safeExchangeRate
          }
        });
      }
      if (onNext) onNext();
    } catch (err) {
      console.error("Classification save error:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-[#EEE9DF] p-4 sm:p-5 md:p-6 shadow-xs space-y-4">
      
      {/* Header & Top Save Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs font-bold text-amber-800 uppercase tracking-wider">
          STEP 1 : TRIP CLASSIFICATION &amp; BASIC CONFIGURATION
        </div>
        <div className="flex items-center space-x-3 self-end sm:self-auto">
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-slate-900 font-bold text-xs shadow-2xs transition-all cursor-pointer"
          >
            {isSubmitting ? 'Saving...' : 'Save & proceed'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Trip Name */}
        <div className="md:col-span-2">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
            Trip Name <span className="text-amber-500">*</span>
          </label>
          <input
            type="text"
            required
            value={formData.trip_name}
            onChange={(e) => handleChange('trip_name', e.target.value)}
            placeholder="e.g. Germany BSSA - 2025 TRIP"
            className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
          />
        </div>

        {/* Trip Category */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
            Trip Category <span className="text-amber-500">*</span>
          </label>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => {
              const isSelected = formData.category_id === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleChange('category_id', cat.id)}
                  className={`flex items-center space-x-2 px-4 py-2.5 rounded-2xl text-xs font-semibold border transition-all ${
                    isSelected
                      ? 'bg-[#FEF9C3] border-[#FACC15] text-[#854D0E] shadow-xs'
                      : 'bg-white border-[#E2E8F0] text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${isSelected ? 'border-[#EAB308] bg-[#EAB308]' : 'border-slate-300'}`}>
                    {isSelected && <span className="w-1.5 h-1.5 bg-white rounded-full"></span>}
                  </span>
                  <span>{cat.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Trip Type */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
            Trip Type <span className="text-amber-500">*</span>
          </label>
          <div className="flex flex-wrap gap-2">
            {types.map((t) => {
              const isSelected = formData.type_id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleChange('type_id', t.id)}
                  className={`flex items-center space-x-2 px-4 py-2.5 rounded-2xl text-xs font-semibold border transition-all ${
                    isSelected
                      ? 'bg-[#FEF9C3] border-[#FACC15] text-[#854D0E] shadow-xs'
                      : 'bg-white border-[#E2E8F0] text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${isSelected ? 'border-[#EAB308] bg-[#EAB308]' : 'border-slate-300'}`}>
                    {isSelected && <span className="w-1.5 h-1.5 bg-white rounded-full"></span>}
                  </span>
                  <span>{t.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* DMC Trip Option */}
        <div className="md:col-span-2 bg-[#FEF9EE] rounded-2xl px-4 py-2.5 border border-[#F2E8D5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              DMC Trip (Destination Management Company)
            </span>
            {formData.is_dmc && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#FACC15] text-[#854D0E] font-bold text-[10px] shadow-2xs">
                DMC Mode Active
              </span>
            )}
          </div>

          <div className="flex items-center space-x-1.5 bg-white p-1 rounded-2xl border border-amber-200/80 shrink-0">
            <button
              type="button"
              onClick={() => handleChange('is_dmc', false)}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                !formData.is_dmc
                  ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Standard Trip
            </button>
            <button
              type="button"
              onClick={() => handleChange('is_dmc', true)}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                formData.is_dmc
                  ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              DMC Trip
            </button>
          </div>
        </div>

        {/* Start Date & End Date (Placed above destination & duration as per workflow) */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
            Start Date
          </label>
          <div className="relative">
            <input
              type="date"
              value={formData.travel_start_date}
              onChange={(e) => handleDateChange('travel_start_date', e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
            End Date
          </label>
          <div className="relative">
            <input
              type="date"
              value={formData.travel_end_date}
              onChange={(e) => handleDateChange('travel_end_date', e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
            />
          </div>
        </div>

        {/* Start Destination (Origin City) */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
            Start Destination (Origin City)
          </label>
          <div className="relative">
            <input
              type="text"
              value={formData.origin_city}
              onChange={(e) => handleChange('origin_city', e.target.value)}
              placeholder="e.g. Mumbai / Delhi / Bengaluru"
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
            />
            <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          </div>
        </div>

        {/* End Destination */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
            Destination
          </label>
          <div className="relative">
            <input
              type="text"
              value={formData.primary_destination}
              onChange={(e) => handleChange('primary_destination', e.target.value)}
              placeholder="e.g. Singapore / Dubai / London"
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
            />
            <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          </div>
        </div>

        {/* Duration: Number of Nights & Days */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
            Number of Nights
          </label>
          <div className="relative">
            <input
              type="number"
              min="0"
              readOnly={hasBothDates}
              placeholder="0"
              value={formData.duration_nights !== undefined ? formData.duration_nights : 0}
              onChange={(e) => handleManualDurationChange('duration_nights', e.target.value)}
              className={`w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm font-bold ${
                hasBothDates
                  ? 'bg-slate-50 text-slate-700 cursor-not-allowed select-none'
                  : 'bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FACC15]'
              }`}
            />
            <Clock className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
            Number of Days
          </label>
          <div className="relative">
            <input
              type="number"
              min="1"
              readOnly={hasBothDates}
              placeholder="0"
              value={formData.duration_days !== undefined && formData.duration_days !== '' ? formData.duration_days : (formData.duration_nights === '' ? '' : (parseInt(formData.duration_nights) || 0) + 1)}
              onChange={(e) => handleManualDurationChange('duration_days', e.target.value)}
              className={`w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm font-bold ${
                hasBothDates
                  ? 'bg-slate-50 text-slate-700 cursor-not-allowed select-none'
                  : 'bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FACC15]'
              }`}
            />
          </div>
          {dateRangeInvalid && (
            <p className="text-[11px] text-red-600 font-semibold mt-1">
              End date cannot be earlier than start date.
            </p>
          )}
        </div>

        {/* Currency & Exchange Rate (ROI) */}
        <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50/70 p-5 rounded-2xl border border-slate-200">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Currency
            </label>
            <CurrencySearchSelect
              value={formData.currency}
              onChange={(code) => handleChange('currency', code)}
            />
            <p className="text-[11px] text-slate-500 mt-1">
              All costs across the sheet will be expressed in this currency.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Currency Exchange Rate (ROI)
            </label>
            <input
              type="number"
              step="any"
              min="0"
              placeholder="00.00"
              value={formData.exchange_rate !== undefined && formData.exchange_rate !== '' ? formData.exchange_rate : ''}
              onChange={(e) => handleChange('exchange_rate', e.target.value === '' ? '' : parseFloat(e.target.value) || 0)}
              className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm font-bold bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
            />
            <p className="text-[11px] text-amber-800 font-semibold mt-1">
              {formData.currency === 'INR' 
                ? 'Base domestic currency (1 INR = 1.0000)' 
                : `1 ${formData.currency} (${getCurrencySymbol(formData.currency)}) = ${formData.exchange_rate} INR (Base conversion rate)`}
            </p>
          </div>
        </div>

      </div>

      {/* Action / Next Button */}
      <div className="flex justify-end pt-4 border-t border-slate-100">
        <button
          type="submit"
          className="flex items-center space-x-2 px-6 py-2.5 rounded-2xl bg-[#FACC15] hover:bg-[#EAB308] text-[#854D0E] font-bold text-sm shadow-sm transition-all"
        >
          <span>Save & Proceed to Participants</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

    </form>
  );
}
