import React, { useState } from 'react';
import { ArrowRight, ArrowLeft } from 'lucide-react';

export default function Step2BasicInfo({ trip, onSave, onNext, onPrev }) {
  const [formData, setFormData] = useState({
    hotel_category: trip?.basic_info?.hotel_category || '4-Star Deluxe',
    meal_plan: trip?.basic_info?.meal_plan || 'Full Board (Buffet)',
    vehicle_type: trip?.basic_info?.vehicle_type || '45-Seater Luxury AC Coach',
    currency: trip?.basic_info?.currency || 'INR',
    exchange_rate: trip?.basic_info?.exchange_rate || 1.0,
    travel_start_date: trip?.basic_info?.travel_start_date || '',
    travel_end_date: trip?.basic_info?.travel_end_date || '',
    primary_destination: trip?.basic_info?.primary_destination || '',
    origin_city: trip?.basic_info?.origin_city || '',
    special_instructions: trip?.basic_info?.special_instructions || '',
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(formData);
    onNext();
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-[#EEE9DF] p-7 shadow-xs space-y-6">
      <div className="inline-block px-4 py-1.5 rounded-full bg-[#FEF3C7] text-[#92400E] font-semibold text-xs tracking-wide uppercase">
        Step 2: Basic Information & Operational Parameters
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Origin City</label>
          <input
            type="text"
            name="origin_city"
            value={formData.origin_city}
            onChange={handleChange}
            placeholder="e.g. Mumbai"
            className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Primary Destination</label>
          <input
            type="text"
            name="primary_destination"
            value={formData.primary_destination}
            onChange={handleChange}
            placeholder="e.g. Singapore"
            className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Travel Start Date</label>
          <input
            type="date"
            name="travel_start_date"
            value={formData.travel_start_date}
            onChange={handleChange}
            className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Travel End Date</label>
          <input
            type="date"
            name="travel_end_date"
            value={formData.travel_end_date}
            onChange={handleChange}
            className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Hotel Category</label>
          <select
            name="hotel_category"
            value={formData.hotel_category}
            onChange={handleChange}
            className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
          >
            <option>3-Star Standard</option>
            <option>4-Star Deluxe</option>
            <option>5-Star Luxury</option>
            <option>Heritage / Boutique</option>
            <option>Youth Hostel / Dormitory</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Meal Plan</label>
          <select
            name="meal_plan"
            value={formData.meal_plan}
            onChange={handleChange}
            className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
          >
            <option>EP (Room Only)</option>
            <option>CP (Continental Breakfast)</option>
            <option>MAP (Breakfast + Dinner)</option>
            <option>AP / Full Board (All Meals)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Vehicle Type</label>
          <input
            type="text"
            name="vehicle_type"
            value={formData.vehicle_type}
            onChange={handleChange}
            placeholder="e.g. 45-Seater Volvo Luxury Coach"
            className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Currency</label>
            <input
              type="text"
              name="currency"
              value={formData.currency}
              onChange={handleChange}
              placeholder="INR / SGD / USD"
              className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Exchange Rate</label>
            <input
              type="number"
              step="any"
              min="0"
              name="exchange_rate"
              placeholder="00.00"
              value={formData.exchange_rate !== undefined && formData.exchange_rate !== '' ? formData.exchange_rate : ''}
              onChange={handleChange}
              className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
            />
          </div>
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Special Instructions & Remarks</label>
          <textarea
            name="special_instructions"
            rows="3"
            value={formData.special_instructions}
            onChange={handleChange}
            placeholder="Dietary requirements (Jain, vegan), wheelchair accessibility, passport guidelines..."
            className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
          />
        </div>
      </div>

      <div className="flex justify-between pt-4 border-t border-slate-100">
        <button
          type="button"
          onClick={onPrev}
          className="flex items-center space-x-2 px-5 py-2.5 rounded-2xl border border-slate-200 text-slate-600 font-semibold text-sm hover:bg-slate-50 transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Previous</span>
        </button>
        <button
          type="submit"
          className="flex items-center space-x-2 px-6 py-2.5 rounded-2xl bg-[#FACC15] hover:bg-[#EAB308] text-[#854D0E] font-bold text-sm shadow-sm transition-all"
        >
          <span>Save & Next</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </form>
  );
}
