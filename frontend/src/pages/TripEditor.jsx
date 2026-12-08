import React, { useState, useEffect } from 'react';
import SidebarStepper from '../components/SidebarStepper';
import Step1Classification from '../components/Step1Classification';
import Step3Participants from '../components/Step3Participants';
import Step5Accommodation from '../components/Step5Accommodation';
import Step4Travel from '../components/Step4Travel';
import Step6Meals from '../components/Step6Meals';
import Step7Activities from '../components/Step7Activities';
import Step8VisaInsurance from '../components/Step8VisaInsurance';
import Step10Overheads from '../components/Step10Overheads';
import Step11CostSummary from '../components/Step11CostSummary';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
  Lock,
  CheckCircle2,
  MessageSquare,
  Eye,
  UserPlus,
  X,
  ShieldCheck,
  Users,
  FileSpreadsheet
} from 'lucide-react';

export default function TripEditor({ tripId, initialStep = 1, onBackToList }) {
  const { user, isSuperAdmin } = useAuth();
  const [currentStep, setCurrentStep] = useState(initialStep || 1);
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);

  // Classifications lookup
  const [categories, setCategories] = useState([]);
  const [types, setTypes] = useState([]);
  const [planningModes, setPlanningModes] = useState([]);

  // Trip-level Editing Access state
  const [accessEmail, setAccessEmail] = useState('');
  const [accessError, setAccessError] = useState(null);
  const [accessBusy, setAccessBusy] = useState(false);
  const [saveStatus, setSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'

  useEffect(() => {
    setCurrentStep(initialStep || 1);
  }, [tripId, initialStep]);

  const loadTripData = async () => {
    try {
      const data = await api.getTrip(tripId);
      setTrip(data);
    } catch (err) {
      alert("Error loading trip: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    async function loadMeta() {
      try {
        const [cats, typs, modes] = await Promise.all([
          api.getCategories(),
          api.getTypes(),
          api.getPlanningModes()
        ]);
        setCategories(cats);
        setTypes(typs);
        setPlanningModes(modes);
      } catch (e) {
        console.error(e);
      }
    }
    loadMeta();
    loadTripData();
  }, [tripId]);

  const hasEditPermission = isSuperAdmin || Boolean(trip?.edit_accesses?.some(a => a.user_id === user?.id));
  const isLockedPending = !isSuperAdmin && trip?.status === 'Pending Approval';
  const canEditTrip = hasEditPermission && !isLockedPending;

  const handleDownloadExcel = () => {
    if (!trip?.id) return;
    const url = api.getExcelDownloadUrl(trip.id);
    const token = localStorage.getItem('vexplore_token');
    fetch(url, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.blob())
      .then(blob => {
        const link = document.createElement('a');
        link.href = window.URL.createObjectURL(blob);
        link.download = `V-Explore_Cost_Sheet_${(trip?.trip_name || 'Trip').replace(/\s+/g, '_')}_${trip.id}.xlsx`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      })
      .catch(err => alert("Error downloading Excel: " + err.message));
  };

  const handleStep1Update = async (fields) => {
    if (!canEditTrip) {
      return;
    }
    setSaveStatus('saving');
    const { basic_info, ...baseFields } = fields;
    // Optimistically update trip so direct step jumps immediately see new dates/nights/currency
    setTrip(prev => prev ? ({
      ...prev,
      ...baseFields,
      basic_info: basic_info ? { ...(prev.basic_info || {}), ...basic_info } : prev.basic_info,
    }) : prev);
    try {
      const updatedBase = await api.updateTripBase(trip.id, baseFields);
      let finalTrip = updatedBase;
      if (basic_info) {
        finalTrip = await api.updateBasicInfo(trip.id, basic_info);
      }
      setTrip(finalTrip);
      setSaveStatus('saved');
    } catch (err) {
      setSaveStatus('error');
      console.error("Error saving step 1:", err);
      throw err;
    }
  };

  const handleSaveStep = async (stepNumber, data) => {
    if (!canEditTrip) {
      return;
    }
    setSaveStatus('saving');
    // Optimistically merge into trip so direct step jumps see fresh participants/accommodations/etc.
    setTrip(prev => {
      if (!prev) return prev;
      switch (stepNumber) {
        case 2: return { ...prev, participants: { ...(prev.participants || {}), ...data } };
        case 3: return { ...prev, accommodations: data };
        case 4: return { ...prev, travel_segments: data };
        case 5: return { ...prev, meals: data };
        case 6: return { ...prev, activities: data };
        case 8: return { ...prev, overheads: data };
        default: return prev;
      }
    });
    try {
      let updated;
      switch (stepNumber) {
        case 2: // Participants
          updated = await api.updateParticipants(trip.id, data);
          break;
        case 3: // Accommodation
          updated = await api.updateAccommodations(trip.id, data);
          break;
        case 4: // Travel
          updated = await api.updateTravelSegments(trip.id, data);
          break;
        case 5: // Meals
          updated = await api.updateMeals(trip.id, data);
          break;
        case 6: // Activities
          updated = await api.updateActivities(trip.id, data);
          break;
        case 7: { // Insurance / Visa
          const visaItems = (data || []).filter(d => d.req_type !== 'insurance').map(d => ({
            country: d.name || 'Visa',
            per_person_cost: parseFloat(d.per_person_cost) || 0,
            total_applicants: parseInt(d.total_applicants) || 0,
            total_cost: parseFloat(d.total_cost) || 0
          }));
          const insuranceItems = (data || []).filter(d => d.req_type === 'insurance').map(d => ({
            provider: d.name || 'Insurance',
            per_person_cost: parseFloat(d.per_person_cost) || 0,
            total_insured: parseInt(d.total_applicants) || 0,
            total_cost: parseFloat(d.total_cost) || 0
          }));
          await api.updateVisas(trip.id, visaItems);
          updated = await api.updateInsurances(trip.id, insuranceItems);
          break;
        }
        case 8: // Overheads
          updated = await api.updateOverheads(trip.id, data);
          break;
        case 9: // Cost Summary
          updated = await api.updateCostSummary(trip.id, data);
          break;
        default:
          break;
      }
      if (updated) setTrip(updated);
      setSaveStatus('saved');
    } catch (err) {
      setSaveStatus('error');
      console.error("Error saving step:", err);
      if (stepNumber !== 9) {
        throw err;
      }
    }
  };

  const handleGrantAccess = async (e) => {
    e.preventDefault();
    if (!accessEmail.trim()) return;
    setAccessError(null);
    setAccessBusy(true);
    try {
      const updatedList = await api.grantTripAccess(trip.id, accessEmail.trim());
      setTrip(prev => ({ ...prev, edit_accesses: updatedList }));
      setAccessEmail('');
    } catch (err) {
      setAccessError(err.message || 'Unable to grant access.');
    } finally {
      setAccessBusy(false);
    }
  };

  const handleRevokeAccess = async (targetUserId, targetEmail) => {
    if (!confirm(`Remove editing access for ${targetEmail}? They will revert to view-only access.`)) {
      return;
    }
    setAccessError(null);
    setAccessBusy(true);
    try {
      const updatedList = await api.revokeTripAccess(trip.id, targetUserId);
      setTrip(prev => ({ ...prev, edit_accesses: updatedList }));
    } catch (err) {
      setAccessError(err.message || 'Unable to revoke access.');
    } finally {
      setAccessBusy(false);
    }
  };

  if (loading) {
    return <div className="text-center py-20 text-slate-400 text-sm">Loading Cost Sheet Editor...</div>;
  }

  const latestChanges = trip?.approvals?.filter(a => a.action === 'Changes Requested').slice(-1)[0];

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBackToList}
            className="flex items-center space-x-1.5 text-xs text-slate-500 hover:text-slate-800 font-semibold mb-2 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to All Cost Sheets</span>
          </button>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#10264B] tracking-tight break-words">
            {trip?.trip_name || 'Travel Cost Sheet'}
          </h1>
        </div>

        {/* Status Pill Badge + Autosave indicator */}
        <div className="self-start sm:self-auto flex items-center gap-2.5">
          {canEditTrip && saveStatus !== 'idle' && (
            <span className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold border ${
              saveStatus === 'saving'
                ? 'bg-amber-50 text-amber-700 border-amber-200 animate-pulse'
                : saveStatus === 'error'
                ? 'bg-red-50 text-red-700 border-red-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}>
              {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'error' ? 'Save failed' : '✓ Autosaved'}
            </span>
          )}
          {trip?.status === 'Approved' && (
            <span className="inline-flex items-center space-x-1.5 px-4 py-1.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold shadow-2xs border border-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
              <span>APPROVED</span>
            </span>
          )}
          {trip?.status === 'Pending Approval' && (
            <span className="inline-flex items-center space-x-1.5 px-4 py-1.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold shadow-2xs border border-amber-300 animate-pulse">
              <span>PENDING APPROVAL</span>
            </span>
          )}
          {trip?.status === 'Changes Requested' && (
            <span className="inline-flex items-center space-x-1.5 px-4 py-1.5 rounded-full bg-orange-100 text-orange-900 text-xs font-black shadow-2xs border border-orange-300">
              <AlertTriangle className="w-3.5 h-3.5 text-orange-700" />
              <span>CHANGES REQUESTED</span>
            </span>
          )}
          {trip?.status === 'Draft' && (
            <span className="inline-flex items-center space-x-1.5 px-4 py-1.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold border border-slate-300 shadow-2xs">
              <span>DRAFT</span>
            </span>
          )}
        </div>
      </div>

      {/* Super Admin Change Request Alert Banner */}
      {trip?.status === 'Changes Requested' && latestChanges && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-3xl p-5 shadow-xs">
          <div className="flex items-start space-x-3.5">
            <div className="w-9 h-9 rounded-2xl bg-[#FACC15] flex items-center justify-center text-slate-900 shrink-0 shadow-2xs">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="space-y-1.5 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-amber-950 text-sm tracking-tight">
                  Super Admin Change Request
                </span>
                <span className="text-xs text-amber-800/80 font-medium">
                  From: <strong>{latestChanges.reviewed_by?.full_name || latestChanges.approver?.full_name || 'Super Admin'}</strong> on {new Date(latestChanges.reviewed_at || latestChanges.created_at).toLocaleString()}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-amber-900 font-medium bg-white/80 p-3.5 rounded-2xl border border-amber-200/80 shadow-2xs">
                "{latestChanges.comment || 'Please review parameters and revise calculations.'}"
              </p>
              {hasEditPermission && (
                <p className="text-[11px] text-amber-800 font-medium">
                  Editing is unlocked. Once your adjustments are complete, go to Step 9 and click <strong>'Request Approval'</strong>.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* View-Only Banner (for Operators without Editing Access) */}
      {!hasEditPermission && (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl px-4 py-3 text-xs font-semibold text-blue-900 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <Eye className="w-4 h-4 text-blue-700 shrink-0" />
            <span>View-Only Mode: You can view all steps and download the cost sheet, but editing access has not been granted for your account.</span>
          </div>
          <span className="text-[11px] text-blue-700 font-medium">Ask the creator or Super Admin to add your email</span>
        </div>
      )}

      {/* Pending Approval Lock Banner for Assigned Operators */}
      {hasEditPermission && isLockedPending && (
        <div className="bg-slate-100 border border-slate-300 rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-700 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <Lock className="w-4 h-4 text-slate-500 shrink-0" />
            <span>Cost sheet is currently <strong>Pending Approval</strong> and locked while awaiting Super Admin review.</span>
          </div>
          <span className="text-[11px] text-slate-500 font-medium">Super Admin approval pending</span>
        </div>
      )}

      {/* Simple Email-ID Based Trip Editing Access Box */}
      <div className="bg-white rounded-3xl border border-[#EEE9DF] p-5 shadow-xs space-y-3">
        <div className="flex items-center space-x-2">
          <Users className="w-4 h-4 text-[#10264B]" />
          <h3 className="font-bold text-sm text-[#10264B]">Editing Access</h3>
        </div>

        {/* Assigned Operators List */}
        <div className="flex flex-wrap gap-2">
          {(trip?.edit_accesses || []).length === 0 ? (
            <span className="text-xs text-slate-400 italic">No operators explicitly assigned yet.</span>
          ) : (
            (trip?.edit_accesses || []).map((acc) => {
              const isCreator = acc.user_id === trip?.created_by_id;
              return (
                <div
                  key={acc.id || acc.user_id}
                  className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-[#FAF8F5] border border-[#EEE9DF] text-xs font-medium text-slate-800"
                >
                  <span>{acc.user?.email || `User #${acc.user_id}`}</span>
                  {isCreator && (
                    <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">
                      Creator
                    </span>
                  )}
                  {hasEditPermission && (
                    <button
                      type="button"
                      disabled={accessBusy}
                      onClick={() => handleRevokeAccess(acc.user_id, acc.user?.email || acc.user_id)}
                      className="text-slate-400 hover:text-red-600 p-0.5 rounded transition-colors cursor-pointer"
                      title="Remove editing access"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Add Registered Operator Email Form (Super Admin or Operators with edit access) */}
        {hasEditPermission && (
          <form onSubmit={handleGrantAccess} className="pt-1 flex flex-col sm:flex-row gap-2">
            <input
              type="email"
              value={accessEmail}
              onChange={(e) => {
                setAccessEmail(e.target.value);
                if (accessError) setAccessError(null);
              }}
              placeholder="Paste registered operator email ID (e.g. operator2@reexplore.com)"
              className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
            />
            <button
              type="submit"
              disabled={accessBusy || !accessEmail.trim()}
              className="inline-flex items-center justify-center space-x-1.5 px-4 py-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-50 text-[#854D0E] font-bold text-xs shadow-2xs transition-all cursor-pointer shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{accessBusy ? 'Adding...' : 'Grant Editing Access'}</span>
            </button>
          </form>
        )}

        {accessError && (
          <p className="text-xs text-red-600 font-medium">{accessError}</p>
        )}
      </div>

      {/* Main 2-column Layout */}
      <div className="flex flex-col lg:flex-row gap-4 sm:gap-6 lg:gap-8 items-start">
        
        {/* Left Sidebar Stepper (Horizontal Pill Bar on Mobile/Tablet) */}
        <SidebarStepper
          currentStep={currentStep}
          onSelectStep={(step) => setCurrentStep(step)}
        />

        {/* Right Dynamic Step View */}
        <div className="flex-1 w-full min-w-0 space-y-4">
          {!canEditTrip && currentStep < 9 && (
            <div className="bg-white rounded-2xl border border-[#EEE9DF] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
              <span className="text-xs font-bold text-slate-600">
                Step {currentStep} of 9 · Read-Only Preview
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadExcel}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  disabled={currentStep <= 1}
                  onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 disabled:opacity-40 hover:bg-slate-50 font-bold text-xs cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentStep(Math.min(9, currentStep + 1))}
                  className="inline-flex items-center space-x-1 px-3.5 py-1.5 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#854D0E] font-bold text-xs cursor-pointer"
                >
                  <span>Next Step</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {currentStep < 9 && (
            <fieldset
              disabled={!canEditTrip}
              className={!canEditTrip ? 'min-w-0 opacity-90 select-none [&_input:disabled]:bg-slate-50 [&_input:disabled]:text-slate-500 [&_input:disabled]:cursor-not-allowed [&_select:disabled]:bg-slate-50 [&_select:disabled]:text-slate-500 [&_select:disabled]:cursor-not-allowed [&_textarea:disabled]:bg-slate-50 [&_textarea:disabled]:text-slate-500 [&_button:disabled]:cursor-not-allowed' : 'min-w-0'}
            >
              {currentStep === 1 && (
                <Step1Classification
                  trip={trip}
                  categories={categories}
                  types={types}
                  onUpdate={handleStep1Update}
                  onNext={() => setCurrentStep(2)}
                />
              )}

              {currentStep === 2 && (
                <Step3Participants
                  trip={trip}
                  onSave={(data) => handleSaveStep(2, data)}
                  onNext={() => setCurrentStep(3)}
                  onPrev={() => setCurrentStep(1)}
                />
              )}

              {currentStep === 3 && (
                <Step5Accommodation
                  trip={trip}
                  onSave={(data) => handleSaveStep(3, data)}
                  onNext={() => setCurrentStep(4)}
                  onPrev={() => setCurrentStep(2)}
                />
              )}

              {currentStep === 4 && (
                <Step4Travel
                  trip={trip}
                  onSave={(data) => handleSaveStep(4, data)}
                  onNext={() => setCurrentStep(5)}
                  onPrev={() => setCurrentStep(3)}
                />
              )}

              {currentStep === 5 && (
                <Step6Meals
                  trip={trip}
                  onSave={(data) => handleSaveStep(5, data)}
                  onNext={() => setCurrentStep(6)}
                  onPrev={() => setCurrentStep(4)}
                />
              )}

              {currentStep === 6 && (
                <Step7Activities
                  trip={trip}
                  onSave={(data) => handleSaveStep(6, data)}
                  onNext={() => setCurrentStep(7)}
                  onPrev={() => setCurrentStep(5)}
                />
              )}

              {currentStep === 7 && (
                <Step8VisaInsurance
                  trip={trip}
                  onSave={(data) => handleSaveStep(7, data)}
                  onNext={() => setCurrentStep(8)}
                  onPrev={() => setCurrentStep(6)}
                />
              )}

              {currentStep === 8 && (
                <Step10Overheads
                  trip={trip}
                  onSave={(data) => handleSaveStep(8, data)}
                  onNext={() => setCurrentStep(9)}
                  onPrev={() => setCurrentStep(7)}
                />
              )}
            </fieldset>
          )}

          {currentStep === 9 && (
            <Step11CostSummary
              trip={trip}
              canEditTrip={canEditTrip}
              hasEditPermission={hasEditPermission}
              onUpdateSummary={(data) => handleSaveStep(9, data)}
              onPrev={() => setCurrentStep(8)}
              onRefresh={loadTripData}
            />
          )}
        </div>

      </div>
    </div>
  );
}
