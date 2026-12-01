import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Plus, Search, FileSpreadsheet, Edit3, Trash2, Calendar, MapPin, Users, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';

export default function TripsList({ onSelectTrip, onNewTrip }) {
  const { user, isSuperAdmin } = useAuth();
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const fetchTrips = async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      const data = await api.getTrips(params);
      setTrips(data);
    } catch (err) {
      console.error("Error fetching trips:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrips();
  }, [statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchTrips();
  };

  const handleDelete = async (id, name, e) => {
    e.stopPropagation();
    if (confirm(`Are you sure you want to delete "${name}"?`)) {
      try {
        await api.deleteTrip(id);
        fetchTrips();
      } catch (err) {
        alert("Failed to delete trip: " + err.message);
      }
    }
  };

  const handleDownloadExcel = (id, name, e) => {
    e.stopPropagation();
    const url = api.getExcelDownloadUrl(id);
    const token = localStorage.getItem('vexplore_token');
    fetch(url, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.blob())
      .then(blob => {
        const link = document.createElement('a');
        link.href = window.URL.createObjectURL(blob);
        link.download = `V-Explore_Cost_Sheet_${name.replace(/\s+/g, '_')}_${id}.xlsx`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      })
      .catch(err => alert("Error downloading Excel: " + err.message));
  };

  return (
    <div className="space-y-6">
      
      {/* Title & Actions Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#10264B]">All Travel Cost Sheets</h1>
            {isSuperAdmin ? (
              <span className="px-3.5 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] font-bold text-xs flex items-center space-x-1.5 shadow-2xs">
                <ShieldCheck className="w-3.5 h-3.5 text-[#92400E]" />
                <span>Company Master View</span>
              </span>
            ) : (
              <span className="px-3.5 py-1 rounded-full bg-[#ECFDF5] text-[#065F46] font-bold text-xs flex items-center space-x-1.5 shadow-2xs">
                <span>My Cost Sheets</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {isSuperAdmin 
              ? "Full company-wide executive visibility across all operator quotes and status lifecycles." 
              : `Strictly viewing cost sheets created by or assigned to you (${user?.full_name || 'Operator'}).`}
          </p>
        </div>
        <button
          onClick={onNewTrip}
          className="flex items-center space-x-2 px-5 py-2.5 rounded-2xl bg-[#FACC15] hover:bg-[#EAB308] text-[#854D0E] font-bold text-sm shadow-sm transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Cost Sheet</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-3xl border border-[#EEE9DF] p-4 flex flex-col md:flex-row gap-4 items-center justify-between shadow-xs">
        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search by trip or client name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-2xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
          />
        </form>

        <div className="flex items-center space-x-2 w-full md:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 rounded-2xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="Draft">Draft</option>
            <option value="Pending Review">Pending Review</option>
            <option value="Approved">Approved</option>
            <option value="Revision Required">Revision Required</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>
      </div>

      {/* Trips Grid */}
      {loading ? (
        <div className="text-center py-16 text-slate-400 text-sm">Loading cost sheets...</div>
      ) : trips.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-3xl border border-[#EEE9DF] text-slate-400 text-sm">
          No travel cost sheets found. Click "Create New Cost Sheet" to get started!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {trips.map((trip) => {
            const tripTypeName = trip.trip_type?.name?.toLowerCase() || trip.type?.name?.toLowerCase() || '';
            const isCommercialOrFit = tripTypeName.includes('commercial') || tripTypeName.includes('fit') || trip.type_id === 2 || trip.type_id === 3;
            const payingPax = trip.cost_summary?.payable_count !== undefined && trip.cost_summary?.payable_count !== null
              ? trip.cost_summary.payable_count
              : (isCommercialOrFit
                  ? ((trip.participants?.girls_count || 0) + (trip.participants?.boys_count || 0) + (trip.participants?.female_faculty_count || 0) + (trip.participants?.male_faculty_count || 0))
                  : ((trip.participants?.girls_count || 0) + (trip.participants?.boys_count || 0)));
            const costPerPax = trip.cost_summary?.cost_per_student || 0;
            const grandTotal = trip.cost_summary?.grand_total || 0;

            return (
              <div
                key={trip.id}
                onClick={() => onSelectTrip(trip)}
                className="bg-white rounded-3xl border border-[#EEE9DF] p-6 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group hover:border-[#FACC15]"
              >
                <div>
                  <div className="flex items-start justify-between mb-3">
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      trip.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' :
                      trip.status === 'Pending Review' ? 'bg-amber-100 text-amber-800' :
                      trip.status === 'Rejected' ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {trip.status}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">
                      {trip.duration_days} Days
                    </span>
                  </div>

                  <h3 className="font-serif font-bold text-lg text-[#10264B] group-hover:text-[#D97706] transition-all line-clamp-1">
                    {trip.trip_name}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium mt-0.5 line-clamp-1">
                    Client: {trip.client_name}
                  </p>

                  <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center space-x-1.5 text-slate-500">
                        <Users className="w-3.5 h-3.5 text-amber-600" />
                        <span>{isCommercialOrFit ? 'Paying Participants:' : 'Paying Students:'}</span>
                      </span>
                      <span className="font-bold text-slate-900">{payingPax} {isCommercialOrFit ? 'Pax' : 'Students'}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Grand Total:</span>
                      <span className="font-semibold text-slate-800">
                        ₹{parseFloat(grandTotal).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-amber-800 block">Price / Person</span>
                    <span className="text-base font-extrabold text-[#854D0E] block leading-tight">
                      ₹{parseFloat(costPerPax).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                    </span>
                  </div>

                  <div className="flex items-center space-x-1.5">
                    <button
                      onClick={(e) => handleDownloadExcel(trip.id, trip.trip_name, e)}
                      title="Download Excel Cost Sheet"
                      className="p-2 rounded-xl text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 transition-all"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => handleDelete(trip.id, trip.trip_name, e)}
                      title="Delete Trip"
                      className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
