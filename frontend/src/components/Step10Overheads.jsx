import React, { useState } from 'react';
import { ArrowRight, ArrowLeft, Plus, Trash2, Wallet } from 'lucide-react';

export default function Step10Overheads({ trip, onSave, onNext, onPrev }) {
  const [overheads, setOverheads] = useState(trip?.overheads || []);

  const addOverhead = () => {
    setOverheads([
      ...overheads,
      {
        category: 'Tour Managers & Guide Tips',
        description: '',
        total_cost: 0,
      }
    ]);
  };

  const updateOverhead = (index, field, value) => {
    const updated = [...overheads];
    updated[index][field] = value;
    setOverheads(updated);
  };

  const removeOverhead = (index) => {
    setOverheads(overheads.filter((_, i) => i !== index));
  };

  const totalCost = overheads.reduce((sum, o) => sum + (parseFloat(o.total_cost) || 0), 0);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const cleanOverheads = overheads.map((o, idx) => ({
        category: (o.category || 'Misc').trim() || 'Misc',
        description: o.description || '',
        total_cost: parseFloat(o.total_cost) || 0,
      }));
      if (onSave) await onSave(cleanOverheads);
      if (onNext) onNext();
    } catch (err) {
      console.error("Save error:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-[#EEE9DF] p-4 sm:p-5 md:p-6 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-block px-3.5 sm:px-4 py-1.5 rounded-full bg-[#FEF3C7] text-[#92400E] font-semibold text-xs tracking-wide uppercase self-start">
          Step 8: Operational Overheads &amp; Logistics
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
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

      <div className="space-y-4 mb-7">
        {overheads.length === 0 ? (
          <div className="relative text-center py-8 px-4 border border-dashed border-slate-200 rounded-2xl bg-white/60 text-slate-500 text-xs font-medium flex flex-col items-center justify-center space-y-3">
            <div className="flex items-center space-x-2 text-slate-500">
              <Wallet className="w-4 h-4 text-slate-400 shrink-0" />
              <span>No overhead expenses added yet.</span>
            </div>
            <button
              type="button"
              onClick={addOverhead}
              className="flex items-center space-x-2 px-5 py-2.5 rounded-2xl bg-[#FEF08A] hover:bg-[#FACC15] text-[#854D0E] font-bold text-xs shadow-2xs border border-[#FDE68A] transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#854D0E]" />
              <span>Add Overhead</span>
            </button>
            <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 z-20">
              <button
                type="button"
                onClick={addOverhead}
                title="Add Overhead"
                className="w-10 h-10 rounded-full bg-white hover:bg-amber-50/60 border-2 border-[#EAB308] hover:border-[#CA8A04] text-[#EAB308] hover:text-[#CA8A04] shadow-xs flex items-center justify-center transition-all hover:scale-110 cursor-pointer"
              >
                <Plus className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>
          </div>
        ) : (
          overheads.map((o, idx) => (
          <div key={idx} className="bg-white rounded-3xl border border-slate-200/90 p-6 space-y-4 shadow-2xs relative">
            <button
              type="button"
              onClick={() => removeOverhead(idx)}
              className="absolute top-5 right-5 text-slate-400 hover:text-red-500 transition-all p-1 cursor-pointer"
              title="Remove Overhead"
            >
              <Trash2 className="w-4 h-4" />
            </button>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Category</label>
                <select
                  value={o.category || 'Tour Managers & Guide Tips'}
                  onChange={(e) => updateOverhead(idx, 'category', e.target.value)}
                  className="w-full px-3 py-2 rounded-2xl border border-slate-200 text-sm font-bold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                >
                  <option>Tour Managers & Guide Tips</option>
                  <option>Toll, Parking & Permits</option>
                  <option>Office Communication & SIM Cards</option>
                  <option>Emergency Medical Reserve</option>
                  <option>Other Logistics</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Description / Notes</label>
                <input
                  type="text"
                  value={o.description || ''}
                  onChange={(e) => updateOverhead(idx, 'description', e.target.value)}
                  placeholder="e.g. Daily stipend and tips for bus crew"
                  className="w-full px-3 py-2 rounded-2xl border border-slate-200 text-sm font-semibold text-slate-800 bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Total Cost (INR)</label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-slate-400 font-medium text-xs select-none">₹</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="00.00"
                    value={o.total_cost !== undefined && o.total_cost !== null && o.total_cost !== '' ? o.total_cost : ''}
                    onChange={(e) => updateOverhead(idx, 'total_cost', e.target.value)}
                    className="w-full pl-7 pr-3 py-2 rounded-2xl border border-slate-200 text-sm font-bold bg-white text-slate-900 placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  />
                </div>
              </div>
            </div>

            {/* Plus button inside a circle half on the bottom line of the added card */}
            {idx === overheads.length - 1 && (
              <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 z-20">
                <button
                  type="button"
                  onClick={addOverhead}
                  title="Add Overhead"
                  className="w-10 h-10 rounded-full bg-white hover:bg-amber-50/60 border-2 border-[#EAB308] hover:border-[#CA8A04] text-[#EAB308] hover:text-[#CA8A04] shadow-xs flex items-center justify-center transition-all hover:scale-110 cursor-pointer"
                >
                  <Plus className="w-5 h-5 stroke-[2.5]" />
                </button>
              </div>
            )}
          </div>
        ))
      )}
    </div>

      {/* Detailed Overheads Cost Calculation Summary Table */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 space-y-3 shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <h4 className="font-bold text-slate-900 text-sm tracking-tight uppercase flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            <span>Overheads Cost Calculation Summary Table</span>
          </h4>
        </div>

        {overheads.length === 0 ? (
          <div className="text-center py-3 text-slate-400 text-xs font-medium">
            No overhead expenses configured yet. Click "+ Add Overhead" above to create an estimate.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase text-[11px]">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Description / Notes</th>
                  <th className="py-2.5 px-3 text-right">Cost (₹)</th>
                  <th className="py-2.5 px-3 text-right">% of Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {overheads.map((o, idx) => {
                  const cost = parseFloat(o.total_cost) || 0;
                  const pct = totalCost > 0 ? ((cost / totalCost) * 100).toFixed(1) : '0.0';
                  return (
                    <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-3 font-bold text-slate-400">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">{o.category || 'General Overhead'}</td>
                      <td className="py-2.5 px-3 text-slate-600 font-medium">{o.description || '—'}</td>
                      <td className="py-2.5 px-3 text-right font-black text-slate-900">
                        ₹{cost.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-500 font-semibold">{pct}%</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 font-black text-slate-900 bg-slate-50/80">
                  <td colSpan="3" className="py-3 px-3 uppercase tracking-wider text-xs">
                    Grand Total Overheads Cost
                  </td>
                  <td className="py-3 px-3 text-right text-base text-[#92400E]">
                    ₹{totalCost.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 px-3 text-right text-xs text-slate-500 font-semibold">100%</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      <div className="flex justify-between items-center pt-4 border-t border-slate-100">
        <div></div>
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
