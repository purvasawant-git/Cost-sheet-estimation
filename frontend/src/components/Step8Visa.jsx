import React, { useState } from 'react';
import { ArrowRight, ArrowLeft, Plus, Trash2, ShieldAlert } from 'lucide-react';

export default function Step8Visa({ trip, onSave, onNext, onPrev }) {
  const [visas, setVisas] = useState(trip?.visas || []);

  const addVisa = () => {
    setVisas([
      ...visas,
      {
        country: 'Singapore',
        per_person_cost: 2500,
        total_applicants: (trip?.participants?.girls_count || 0) + (trip?.participants?.boys_count || 0) + 4,
        total_cost: 0,
      }
    ]);
  };

  const updateVisa = (index, field, value) => {
    const updated = [...visas];
    updated[index][field] = value;
    if (field === 'per_person_cost' || field === 'total_applicants') {
      const pCost = parseFloat(field === 'per_person_cost' ? value : updated[index].per_person_cost) || 0;
      const count = parseInt(field === 'total_applicants' ? value : updated[index].total_applicants) || 0;
      updated[index].total_cost = pCost * count;
    }
    setVisas(updated);
  };

  const removeVisa = (index) => {
    setVisas(visas.filter((_, i) => i !== index));
  };

  const totalCost = visas.reduce((sum, v) => sum + (parseFloat(v.total_cost) || 0), 0);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (onSave) await onSave(visas);
      if (onNext) onNext();
    } catch (err) {
      console.error("Save error:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-[#EEE9DF] p-7 shadow-xs space-y-6">
      <div className="flex items-center justify-between">
        <div className="inline-block px-4 py-1.5 rounded-full bg-[#FEF3C7] text-[#92400E] font-semibold text-xs tracking-wide uppercase">
          Step 7: Visa Processing
        </div>
        <button
          type="button"
          onClick={addVisa}
          className="flex items-center space-x-1.5 px-4 py-2 rounded-2xl bg-[#FEF9C3] hover:bg-[#FEF08A] text-[#854D0E] font-bold text-xs border border-[#FDE68A] transition-all"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Visa Requirement</span>
        </button>
      </div>

      <div className="space-y-4">
        {visas.map((v, idx) => (
          <div key={idx} className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-4 relative">
            <button
              type="button"
              onClick={() => removeVisa(idx)}
              className="absolute top-4 right-4 text-slate-400 hover:text-red-500 transition-all"
            >
              <Trash2 className="w-4 h-4" />
            </button>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Country / Visa Type</label>
                <input
                  type="text"
                  value={v.country || ''}
                  onChange={(e) => updateVisa(idx, 'country', e.target.value)}
                  placeholder="e.g. Singapore Tourist e-Visa"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Per Pax Fee (INR)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="00.00"
                  value={v.per_person_cost && parseFloat(v.per_person_cost) !== 0 ? v.per_person_cost : ''}
                  onChange={(e) => updateVisa(idx, 'per_person_cost', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Total Applicants</label>
                <input
                  type="number"
                  min="0"
                  placeholder="00.00"
                  value={v.total_applicants !== undefined && v.total_applicants !== '' && v.total_applicants !== 0 ? v.total_applicants : ''}
                  onChange={(e) => updateVisa(idx, 'total_applicants', e.target.value === '' ? '' : parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white placeholder:text-slate-300 placeholder:font-normal"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Total Cost (INR)</label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="00.00"
                  value={v.total_cost}
                  readOnly
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold bg-slate-100 text-slate-900"
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-between items-center pt-4 border-t border-slate-100">
        <div className="text-sm font-bold text-slate-800">
          Total Visa Cost: <span className="text-[#854D0E] text-base">₹{totalCost.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
        </div>
        <div className="flex space-x-3">
          <button
            type="button"
            onClick={onPrev}
            className="flex items-center space-x-2 px-5 py-2.5 rounded-2xl border border-slate-200 text-slate-600 font-semibold text-sm hover:bg-slate-50 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Previous</span>
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex items-center space-x-2 px-6 py-2.5 rounded-2xl bg-[#FACC15] hover:bg-[#EAB308] text-[#854D0E] font-bold text-sm shadow-sm transition-all cursor-pointer"
          >
            <span>{isSubmitting ? 'Saving...' : 'Save & Next'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </form>
  );
}
