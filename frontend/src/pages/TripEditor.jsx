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
import { ArrowLeft, AlertTriangle, Lock, Sparkles, CheckCircle2, MessageSquare, History, ExternalLink, X, Clock, FileText, Activity } from 'lucide-react';

export default function TripEditor({ tripId, onBackToList }) {
  const { user, isSuperAdmin } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);

  // Classifications lookup
  const [categories, setCategories] = useState([]);
  const [types, setTypes] = useState([]);
  const [planningModes, setPlanningModes] = useState([]);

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

  const handleStep1Update = async (fields) => {
    try {
      const { basic_info, ...baseFields } = fields;
      const updatedBase = await api.updateTripBase(trip.id, baseFields);
      let finalTrip = updatedBase;
      if (basic_info) {
        finalTrip = await api.updateBasicInfo(trip.id, basic_info);
      }
      setTrip(finalTrip);
    } catch (err) {
      alert("Error saving: " + err.message);
      throw err;
    }
  };

  const handleSaveStep = async (stepNumber, data) => {
    try {
      let updated;
      switch (stepNumber) {
        case 2: // Participants
          updated = await api.updateParticipants(trip.id, data);
          break;
        case 3: // Accommodation (moved before travel!)
          updated = await api.updateAccommodations(trip.id, data);
          break;
        case 4: // Travel (moved after accommodation!)
          updated = await api.updateTravelSegments(trip.id, data);
          break;
        case 5: // Meals
          updated = await api.updateMeals(trip.id, data);
          break;
        case 6: // Activities
          updated = await api.updateActivities(trip.id, data);
          break;
        case 7: { // Visa / Insurance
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
    } catch (err) {
      alert("Error saving step: " + err.message);
      if (stepNumber !== 9) {
        throw err;
      }
    }
  };

  if (loading) {
    return <div className="text-center py-20 text-slate-400 text-sm">Loading Cost Sheet Editor...</div>;
  }

  const latestRevision = trip?.approvals?.filter(a => a.action === 'Revision Required').slice(-1)[0];
  const isLocked = !isSuperAdmin && (trip?.status === 'Pending Review' || trip?.status === 'Approved');

  return (
    <div className="space-y-6">
      
      {/* Header matching screenshot theme */}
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
          <h1 className="font-serif text-3xl font-bold text-[#10264B] tracking-tight">
            {trip?.trip_name || 'Travel Cost Sheet'}
          </h1>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            {trip?.duration_nights || 0} Nights / {trip?.duration_days || 1} Days • {trip?.basic_info?.primary_destination || 'Tour'} • Status: <span className="font-bold text-amber-700">{trip?.status}</span>
            {trip?.created_by && (
              <span className="ml-2 text-slate-400">· Created by <strong className="text-slate-700">{trip.created_by.full_name}</strong></span>
            )}
          </p>
        </div>

        {/* Status Pill Badge */}
        <div className="self-start sm:self-auto">
          {trip?.status === 'Approved' && (
            <span className="inline-flex items-center space-x-1.5 px-4 py-1.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold shadow-2xs border border-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
              <span>APPROVED BY SUPER ADMIN</span>
            </span>
          )}
          {trip?.status === 'Pending Review' && (
            <span className="inline-flex items-center space-x-1.5 px-4 py-1.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold shadow-2xs border border-amber-300 animate-pulse">
              <span>PENDING SUPER ADMIN REVIEW</span>
            </span>
          )}
          {trip?.status === 'Revision Required' && (
            <span className="inline-flex items-center space-x-1.5 px-4 py-1.5 rounded-full bg-amber-200 text-amber-900 text-xs font-black shadow-2xs border border-amber-400">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-800" />
              <span>REVISION REQUIRED</span>
            </span>
          )}
          {trip?.status === 'Draft' && (
            <span className="inline-flex items-center space-x-1.5 px-4 py-1.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold border border-slate-300 shadow-2xs">
              <span>DRAFT</span>
            </span>
          )}
        </div>
      </div>

      {/* 1. Super Admin Revision Note Alert Banner (Prominently shown if Revision is Required) */}
      {trip?.status === 'Revision Required' && latestRevision && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-3xl p-5 shadow-xs animate-in fade-in duration-200">
          <div className="flex items-start space-x-3.5">
            <div className="w-9 h-9 rounded-2xl bg-[#FACC15] flex items-center justify-center text-slate-900 shrink-0 shadow-2xs">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="space-y-1.5 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-amber-950 text-sm tracking-tight">
                  Super Admin Revision Note
                </span>
                <span className="text-xs text-amber-800/80 font-medium">
                  From: <strong>{latestRevision.approver?.full_name || 'Super Admin'}</strong> on {new Date(latestRevision.created_at).toLocaleString()}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-amber-900 font-medium bg-white/80 p-3.5 rounded-2xl border border-amber-200/80 shadow-2xs">
                "{latestRevision.comment || 'Please review parameters and revise calculations as discussed.'}"
              </p>
              <p className="text-[11px] text-amber-800 font-medium">
                Editing is unlocked. Once your adjustments are complete, go to Step 9 and click <strong>'Resubmit for Approval'</strong>.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 2. Read-Only Lock Banner for Operators */}
      {isLocked && (
        <div className="bg-slate-100 border border-slate-300 rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-700 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <Lock className="w-4 h-4 text-slate-500 shrink-0" />
            <span>Cost sheet is locked in <strong>{trip?.status}</strong> state (Read-Only for Operators).</span>
          </div>
          <span className="text-[11px] text-slate-500 font-medium">Super Admin final review in effect</span>
        </div>
      )}

      {/* Main 2-column Layout */}
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        
        {/* Left 10-step Sidebar Stepper */}
        <SidebarStepper
          currentStep={currentStep}
          onSelectStep={(step) => setCurrentStep(step)}
        />

        {/* Right Dynamic Step View */}
        <div className="flex-1 w-full">
          {/* Step 1: Redesigned Trip Classification */}
          {currentStep === 1 && (
            <Step1Classification
              trip={trip}
              categories={categories}
              types={types}
              onUpdate={handleStep1Update}
              onNext={() => setCurrentStep(2)}
            />
          )}

          {/* Step 2: Participants Demographics & Accommodation allocation */}
          {currentStep === 2 && (
            <Step3Participants
              trip={trip}
              onSave={(data) => handleSaveStep(2, data)}
              onNext={() => setCurrentStep(3)}
              onPrev={() => setCurrentStep(1)}
            />
          )}

          {/* Step 3: Accommodation (Exchanged placement: Accommodation first!) */}
          {currentStep === 3 && (
            <Step5Accommodation
              trip={trip}
              onSave={(data) => handleSaveStep(3, data)}
              onNext={() => setCurrentStep(4)}
              onPrev={() => setCurrentStep(2)}
            />
          )}

          {/* Step 4: Travel Logistics (Exchanged placement: Travel after accommodation!) */}
          {currentStep === 4 && (
            <Step4Travel
              trip={trip}
              onSave={(data) => handleSaveStep(4, data)}
              onNext={() => setCurrentStep(5)}
              onPrev={() => setCurrentStep(3)}
            />
          )}

          {/* Step 5: Meals */}
          {currentStep === 5 && (
            <Step6Meals
              trip={trip}
              onSave={(data) => handleSaveStep(5, data)}
              onNext={() => setCurrentStep(6)}
              onPrev={() => setCurrentStep(4)}
            />
          )}

          {/* Step 6: Activities */}
          {currentStep === 6 && (
            <Step7Activities
              trip={trip}
              onSave={(data) => handleSaveStep(6, data)}
              onNext={() => setCurrentStep(7)}
              onPrev={() => setCurrentStep(5)}
            />
          )}

          {/* Step 7: Visa / Insurance */}
          {currentStep === 7 && (
            <Step8VisaInsurance
              trip={trip}
              onSave={(data) => handleSaveStep(7, data)}
              onNext={() => setCurrentStep(8)}
              onPrev={() => setCurrentStep(6)}
            />
          )}

          {/* Step 8: Overheads */}
          {currentStep === 8 && (
            <Step10Overheads
              trip={trip}
              onSave={(data) => handleSaveStep(8, data)}
              onNext={() => setCurrentStep(9)}
              onPrev={() => setCurrentStep(7)}
            />
          )}

          {/* Step 9: Cost Summary */}
          {currentStep === 9 && (
            <Step11CostSummary
              trip={trip}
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
