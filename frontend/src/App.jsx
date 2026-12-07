import React, { useState, useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Login from './pages/Login';
import TripsList from './pages/TripsList';
import TripEditor from './pages/TripEditor';
import UsersManagement from './pages/UsersManagement';
import AuditLogs from './pages/AuditLogs';
import { api } from './api/client';
import { Clock, MapPin, X } from 'lucide-react';
import CurrencySearchSelect from './components/CurrencySearchSelect';

export default function App() {
  const { user, loading } = useAuth();
  const initialParams = new URLSearchParams(window.location.search);
  const urlTripIdParam = initialParams.get('trip_id');
  const urlViewParam = initialParams.get('view');

  const [activeView, setActiveView] = useState(urlTripIdParam ? 'editor' : 'trips'); // 'trips' | 'editor' | 'users' | 'audit'
  const [activeTripId, setActiveTripId] = useState(urlTripIdParam ? parseInt(urlTripIdParam, 10) : null);
  const [initialStep, setInitialStep] = useState(urlViewParam === 'approval' ? 9 : 1);

  // New Trip Modal & Form State
  const [showNewTripModal, setShowNewTripModal] = useState(false);
  const [categories, setCategories] = useState([]);
  const [types, setTypes] = useState([]);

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

  const [modalForm, setModalForm] = useState({
    trip_name: '',
    category_id: 2,
    type_id: 1,
    is_dmc: false,
    duration_nights: 0,
    origin_city: '',
    primary_destination: '',
    travel_start_date: '',
    travel_end_date: '',
    currency: 'INR',
    exchange_rate: 1.0,
  });

  useEffect(() => {
    // Prevent mouse wheel from inadvertently incrementing/decrementing number inputs
    const handleWheel = (e) => {
      if (document.activeElement && document.activeElement.tagName === 'INPUT' && document.activeElement.type === 'number') {
        document.activeElement.blur();
      }
    };
    window.addEventListener('wheel', handleWheel, { passive: true });
    return () => window.removeEventListener('wheel', handleWheel);
  }, []);

  const loadMeta = async () => {
    try {
      const [cats, typs] = await Promise.all([
        api.getCategories(),
        api.getTypes()
      ]);
      setCategories(cats || []);
      setTypes(typs || []);
      if (cats?.length) setModalForm(prev => ({ ...prev, category_id: cats.some(c => c.id === prev.category_id) ? prev.category_id : cats[0].id }));
      if (typs?.length) setModalForm(prev => ({ ...prev, type_id: typs.some(t => t.id === prev.type_id) ? prev.type_id : typs[0].id }));
    } catch (e) {
      console.error("Error loading classification metadata:", e);
    }
  };

  useEffect(() => {
    if (user) {
      loadMeta();
    }
  }, [user]);

  useEffect(() => {
    if (showNewTripModal && (categories.length === 0 || types.length === 0)) {
      loadMeta();
    }
  }, [showNewTripModal]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center text-sm font-semibold text-slate-500">
        Initializing V-Explore Portal...
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  const handleSelectTrip = (trip) => {
    setActiveTripId(trip.id);
    setInitialStep(1);
    setActiveView('editor');
    window.history.replaceState(null, '', `/?trip_id=${trip.id}`);
  };

  const handleBackToList = () => {
    setActiveView('trips');
    setInitialStep(1);
    window.history.replaceState(null, '', '/');
  };

  const modalHasBothDates = parseIsoUtc(modalForm.travel_start_date) !== null && parseIsoUtc(modalForm.travel_end_date) !== null;
  const modalDateRangeInvalid = modalHasBothDates && parseIsoUtc(modalForm.travel_end_date) < parseIsoUtc(modalForm.travel_start_date);

  const handleModalFieldChange = (field, val) => {
    setModalForm(prev => {
      const updated = { ...prev, [field]: val };
      if (field === 'travel_start_date' || field === 'travel_end_date') {
        const start = field === 'travel_start_date' ? val : updated.travel_start_date;
        const end = field === 'travel_end_date' ? val : updated.travel_end_date;
        updated.duration_nights = computeNightsFromDates(start, end, prev.duration_nights || 0);
      }
      return updated;
    });
  };

  const handleModalManualDuration = (field, rawVal) => {
    if (modalHasBothDates) return;
    if (rawVal === '') {
      setModalForm(prev => ({ ...prev, duration_nights: '' }));
      return;
    }
    const parsed = Math.max(0, parseInt(rawVal, 10) || 0);
    if (field === 'duration_nights') {
      setModalForm(prev => ({ ...prev, duration_nights: parsed }));
    } else {
      const days = Math.max(1, parsed);
      setModalForm(prev => ({ ...prev, duration_nights: days - 1 }));
    }
  };

  const handleCreateNewTrip = async (e) => {
    e.preventDefault();
    try {
      const nights = Math.max(0, parseInt(modalForm.duration_nights) || 0);
      const days = nights + 1; // Nights + 1 = Days

      const created = await api.createTrip({
        trip_name: modalForm.trip_name || 'New Travel Cost Sheet',
        category_id: modalForm.category_id || (categories[0]?.id || 2),
        type_id: modalForm.type_id || (types[0]?.id || 1),
        is_dmc: Boolean(modalForm.is_dmc),
        duration_nights: nights,
        duration_days: days,
        origin_city: modalForm.origin_city,
        primary_destination: modalForm.primary_destination,
        travel_start_date: modalForm.travel_start_date,
        travel_end_date: modalForm.travel_end_date,
        currency: modalForm.currency || 'INR',
        exchange_rate: parseFloat(modalForm.exchange_rate) || 1.0,
      });

      setShowNewTripModal(false);
      setModalForm({
        trip_name: '',
        category_id: categories[0]?.id || 2,
        type_id: types[0]?.id || 1,
        is_dmc: false,
        duration_nights: 0,
        origin_city: '',
        primary_destination: '',
        travel_start_date: '',
        travel_end_date: '',
        currency: 'INR',
        exchange_rate: 1.0,
      });

      setActiveTripId(created.id);
      setInitialStep(1);
      setActiveView('editor');
      window.history.replaceState(null, '', `/?trip_id=${created.id}`);
    } catch (err) {
      alert("Error creating cost sheet: " + err.message);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#0F172A] flex flex-col font-sans">
      <Navbar
        activeView={activeView}
        setActiveView={setActiveView}
        onNewTrip={() => setShowNewTripModal(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-5 lg:px-6 py-5 sm:py-8">
        {activeView === 'trips' && (
          <TripsList
            onSelectTrip={handleSelectTrip}
            onNewTrip={() => setShowNewTripModal(true)}
          />
        )}

        {activeView === 'editor' && (
          <TripEditor
            tripId={activeTripId || 1}
            initialStep={initialStep}
            onBackToList={handleBackToList}
            onOpenAuditLogs={() => setActiveView('audit')}
          />
        )}

        {activeView === 'users' && <UsersManagement />}

        {activeView === 'audit' && <AuditLogs />}
      </main>

      {/* Redesigned Quick New Trip Modal */}
      {showNewTripModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-[#EEE9DF] max-w-xl w-full p-5 sm:p-7 shadow-2xl space-y-5 sm:space-y-6 my-4 sm:my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-serif text-2xl font-bold text-[#10264B]">Create New Cost Sheet</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewTripModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleCreateNewTrip} className="space-y-4">
              
              {/* Trip Name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Trip Name <span className="text-amber-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Germany BSSA - 2025 TRIP"
                  value={modalForm.trip_name}
                  onChange={(e) => handleModalFieldChange('trip_name', e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                />
              </div>

              {/* Category & Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Trip Category <span className="text-amber-500">*</span>
                  </label>
                  <select
                    value={modalForm.category_id}
                    onChange={(e) => handleModalFieldChange('category_id', parseInt(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-2xl border border-slate-200 text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  >
                    {categories.length === 0 ? (
                      <option value="">Loading categories...</option>
                    ) : (
                      categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Trip Type <span className="text-amber-500">*</span>
                  </label>
                  <select
                    value={modalForm.type_id}
                    onChange={(e) => handleModalFieldChange('type_id', parseInt(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-2xl border border-slate-200 text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  >
                    {types.length === 0 ? (
                      <option value="">Loading types...</option>
                    ) : (
                      types.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              {/* DMC Trip Feature Selector */}
              <div className="bg-[#FEF9EE] rounded-2xl p-3 border border-[#F2E8D5] flex items-center justify-between">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      DMC Trip
                    </span>
                    {modalForm.is_dmc && (
                      <span className="px-2 py-0.5 rounded-full bg-[#FACC15] text-[#854D0E] font-bold text-[10px]">
                        Active
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center space-x-1 bg-white p-1 rounded-xl border border-amber-200">
                  <button
                    type="button"
                    onClick={() => handleModalFieldChange('is_dmc', false)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      !modalForm.is_dmc ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Standard
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModalFieldChange('is_dmc', true)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      modalForm.is_dmc ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    DMC
                  </button>
                </div>
              </div>

              {/* Dates */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={modalForm.travel_start_date}
                    onChange={(e) => handleModalFieldChange('travel_start_date', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={modalForm.travel_end_date}
                    onChange={(e) => handleModalFieldChange('travel_end_date', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  />
                </div>
              </div>

              {/* Start Destination & Destination */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Start Destination (Origin)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="e.g. Mumbai"
                      value={modalForm.origin_city}
                      onChange={(e) => handleModalFieldChange('origin_city', e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                    />
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Destination
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="e.g. Singapore"
                      value={modalForm.primary_destination}
                      onChange={(e) => handleModalFieldChange('primary_destination', e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                    />
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Number of Nights
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      readOnly={modalHasBothDates}
                      placeholder="0"
                      value={modalForm.duration_nights !== undefined ? modalForm.duration_nights : 0}
                      onChange={(e) => handleModalManualDuration('duration_nights', e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border border-slate-200 font-bold text-sm ${
                        modalHasBothDates
                          ? 'text-slate-700 bg-slate-50 cursor-not-allowed select-none focus:outline-none'
                          : 'text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#FACC15]'
                      }`}
                    />
                    <Clock className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Number of Days
                  </label>
                  <input
                    type="number"
                    min="1"
                    readOnly={modalHasBothDates}
                    placeholder="0"
                    value={modalForm.duration_nights === '' ? '' : (parseInt(modalForm.duration_nights) || 0) + 1}
                    onChange={(e) => handleModalManualDuration('duration_days', e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border border-slate-200 font-bold text-sm ${
                      modalHasBothDates
                        ? 'text-slate-700 bg-slate-50 cursor-not-allowed select-none focus:outline-none'
                        : 'text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#FACC15]'
                    }`}
                  />
                  {modalDateRangeInvalid && (
                    <p className="text-[11px] text-red-600 font-semibold mt-1">
                      End date cannot be earlier than start date.
                    </p>
                  )}
                </div>
              </div>

              {/* Currency & ROI */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Currency
                  </label>
                  <CurrencySearchSelect
                    value={modalForm.currency}
                    onChange={(code) => handleModalFieldChange('currency', code)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Currency Exchange Rate (ROI)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder="00.00"
                    value={modalForm.exchange_rate !== undefined && modalForm.exchange_rate !== '' ? modalForm.exchange_rate : ''}
                    onChange={(e) => handleModalFieldChange('exchange_rate', e.target.value === '' ? '' : parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  />
                  <p className="text-[10px] text-amber-800 font-medium mt-0.5">
                    {modalForm.currency === 'INR' ? '1 INR = 1.0000' : `1 ${modalForm.currency} = ${modalForm.exchange_rate} INR`}
                  </p>
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="flex justify-end space-x-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowNewTripModal(false)}
                  className="px-5 py-2.5 rounded-2xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-2xl bg-[#FACC15] hover:bg-[#EAB308] text-[#854D0E] font-bold text-xs shadow-sm transition-all"
                >
                  Create & Open Editor
                </button>
              </div>

            </form>
          </div>
        </div>
      )}
    </div>
  );
}
