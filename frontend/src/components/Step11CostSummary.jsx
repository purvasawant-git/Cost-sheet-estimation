import React, { useState, useEffect, useRef } from 'react';
import { 
  ArrowLeft, FileSpreadsheet, CheckCircle, Send, AlertTriangle, 
  XCircle, RefreshCw, Users, TrendingUp
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { getCurrencySymbol } from '../utils/currencies';

export default function Step11CostSummary({ trip, canEditTrip = true, hasEditPermission = true, onUpdateSummary, onPrev, onRefresh }) {
  const { isSuperAdmin } = useAuth();
  const summary = trip?.cost_summary || {};

  const currency = trip?.basic_info?.currency || 'INR';
  const currencySymbol = getCurrencySymbol(currency);
  const exchangeRate = parseFloat(trip?.basic_info?.exchange_rate) || 1.0;
  
  const isDomestic = trip?.category?.name?.toLowerCase().includes('domestic') || trip?.category_id === 1;

  // Check if trip is a Commercial or FIT Trip
  const tripTypeName = trip?.trip_type?.name?.toLowerCase() || trip?.type?.name?.toLowerCase() || '';
  const isCommercialOrFit = 
    tripTypeName.includes('commercial') ||
    tripTypeName.includes('fit') ||
    trip?.type_id === 2 ||
    trip?.type_id === 3;

  // Local state for interactive pricing controls
  const [marginType, setMarginType] = useState(summary.margin_type || 'percentage'); // 'percentage' | 'amount'
  const [marginPercentage, setMarginPercentage] = useState(summary.margin_percentage !== undefined && summary.margin_percentage !== null ? summary.margin_percentage : 10.0);
  const [marginAmount, setMarginAmount] = useState(summary.margin_amount !== undefined && summary.margin_amount !== null ? summary.margin_amount : 0.0);

  const [gstPercentage, setGstPercentage] = useState(summary.gst_percentage !== undefined && summary.gst_percentage !== null ? summary.gst_percentage : 5.0);

  const [tcsType, setTcsType] = useState(summary.tcs_type || 'percentage'); // 'percentage' | 'amount'
  const [tcsPercentage, setTcsPercentage] = useState(summary.tcs_percentage !== undefined && summary.tcs_percentage !== null ? summary.tcs_percentage : (isDomestic ? 0.0 : 5.0));
  const [tcsAmount, setTcsAmount] = useState(summary.tcs_amount !== undefined && summary.tcs_amount !== null ? summary.tcs_amount : 0.0);

  // Paying pax calculation:
  // - If Commercial or FIT: every adult and kid is payable except staff
  // - If Institute: only students are payable
  const studentsCount = (trip?.participants?.girls_count || 0) + (trip?.participants?.boys_count || 0);
  const adultsCount = (trip?.participants?.female_faculty_count || 0) + (trip?.participants?.male_faculty_count || 0);
  const defaultPayableCount = isCommercialOrFit ? (studentsCount + adultsCount) : studentsCount;

  const initialPayingCount = summary.payable_count || defaultPayableCount || (trip?.participants?.total_pax || 20);
  const [payingStudents, setPayingStudents] = useState(initialPayingCount);

  const [approvalComment, setApprovalComment] = useState('');
  const [showChangesModal, setShowChangesModal] = useState(false);
  const [changesCommentError, setChangesCommentError] = useState(null);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [approvalFeedback, setApprovalFeedback] = useState(null);

  const tripIdRef = useRef(trip?.id);
  // Sync state only when switching to a different trip, preventing typing resets
  useEffect(() => {
    if (summary && trip?.id && trip.id !== tripIdRef.current) {
      tripIdRef.current = trip.id;
      if (summary.margin_type) setMarginType(summary.margin_type);
      if (summary.margin_percentage !== undefined && summary.margin_percentage !== null) setMarginPercentage(summary.margin_percentage);
      if (summary.margin_amount !== undefined && summary.margin_amount !== null) setMarginAmount(summary.margin_amount);
      if (summary.gst_percentage !== undefined && summary.gst_percentage !== null) setGstPercentage(summary.gst_percentage);
      if (summary.tcs_type) setTcsType(summary.tcs_type);
      if (summary.tcs_percentage !== undefined && summary.tcs_percentage !== null) setTcsPercentage(summary.tcs_percentage);
      if (summary.tcs_amount !== undefined && summary.tcs_amount !== null) setTcsAmount(summary.tcs_amount);
      if (summary.payable_count || summary.total_students) {
        setPayingStudents(summary.payable_count || summary.total_students);
      }
    }
  }, [trip?.id, summary]);

  // Bucket Calculations
  const bucketA_FC = parseFloat(summary.bucket_foreign_amount !== undefined ? summary.bucket_foreign_amount : (currency !== 'INR' ? summary.total_direct_costs : 0)) || 0;
  const bucketA_INR = currency !== 'INR' ? (bucketA_FC * exchangeRate) : 0;
  const bucketB_INR = parseFloat(summary.bucket_inr_amount !== undefined ? summary.bucket_inr_amount : (currency === 'INR' ? (parseFloat(summary.total_direct_costs || 0) + parseFloat(summary.overheads_cost || 0)) : summary.overheads_cost)) || 0;
  
  const netCost = parseFloat(summary.subtotal || (bucketA_INR + bucketB_INR)) || 0;

  // Margin Computation (supports empty string for complete deletion)
  const activeMarginAmount = marginType === 'amount' 
    ? (marginAmount === '' ? 0 : (parseFloat(marginAmount) || 0))
    : (netCost * ((marginPercentage === '' ? 0 : (parseFloat(marginPercentage) || 0)) / 100));
    
  const activeMarginPercentage = marginType === 'amount'
    ? (netCost > 0 ? ((activeMarginAmount / netCost) * 100) : 0)
    : (marginPercentage === '' ? 0 : (parseFloat(marginPercentage) || 0));

  const quotedCost = netCost + activeMarginAmount;

  // GST Computation (applied on Quoted Cost)
  const activeGstPercentage = gstPercentage === '' ? 0 : (parseFloat(gstPercentage) || 0);
  const activeGstAmount = quotedCost * (activeGstPercentage / 100);
  const postGstTotal = quotedCost + activeGstAmount;

  // TCS Computation (Strictly 0 for Domestic; on post-GST total for International)
  const activeTcsAmount = isDomestic
    ? 0
    : (tcsType === 'amount' 
        ? (tcsAmount === '' ? 0 : (parseFloat(tcsAmount) || 0))
        : (postGstTotal * ((tcsPercentage === '' ? 0 : (parseFloat(tcsPercentage) || 0)) / 100)));

  const activeTcsPercentage = isDomestic
    ? 0
    : (tcsType === 'amount'
        ? (postGstTotal > 0 ? ((activeTcsAmount / postGstTotal) * 100) : 0)
        : (tcsPercentage === '' ? 0 : (parseFloat(tcsPercentage) || 0)));

  const grandTotal = isDomestic
    ? (postGstTotal)
    : (postGstTotal + activeTcsAmount);

  const currentPayableCount = (payingStudents === '' || parseInt(payingStudents) <= 0) ? 1 : (parseInt(payingStudents) || 1);
  const costPerStudentBeforeTax = currentPayableCount > 0 ? (netCost / currentPayableCount) : 0;
  const costPerStudentAfterTax = currentPayableCount > 0 ? (grandTotal / currentPayableCount) : 0;
  const costPerStudent = costPerStudentAfterTax;
  const netProfit = activeMarginAmount;
  const profitPerStudent = currentPayableCount > 0 ? (netProfit / currentPayableCount) : 0;

  // Debounced API sync to avoid network spam and input overwriting while typing
  const debounceTimerRef = useRef(null);

  const pushUpdate = (updatedState) => {
    const nextMarginType = updatedState.marginType ?? marginType;
    const nextMarginPct = updatedState.marginPercentage !== undefined 
      ? (updatedState.marginPercentage === '' ? 0 : parseFloat(updatedState.marginPercentage) || 0) 
      : activeMarginPercentage;
    const nextMarginAmt = updatedState.marginAmount !== undefined 
      ? (updatedState.marginAmount === '' ? 0 : parseFloat(updatedState.marginAmount) || 0) 
      : activeMarginAmount;
    
    const nextGstPct = updatedState.gstPercentage !== undefined 
      ? (updatedState.gstPercentage === '' ? 0 : parseFloat(updatedState.gstPercentage) || 0) 
      : activeGstPercentage;
    
    const nextTcsType = updatedState.tcsType ?? tcsType;
    const nextTcsPct = isDomestic 
      ? 0 
      : (updatedState.tcsPercentage !== undefined 
          ? (updatedState.tcsPercentage === '' ? 0 : parseFloat(updatedState.tcsPercentage) || 0) 
          : activeTcsPercentage);
    const nextTcsAmt = isDomestic 
      ? 0 
      : (updatedState.tcsAmount !== undefined 
          ? (updatedState.tcsAmount === '' ? 0 : parseFloat(updatedState.tcsAmount) || 0) 
          : activeTcsAmount);

    const nextPayable = updatedState.payingStudents !== undefined 
      ? (updatedState.payingStudents === '' ? currentPayableCount : parseInt(updatedState.payingStudents) || currentPayableCount) 
      : currentPayableCount;

    if (!canEditTrip) return;
    if (onUpdateSummary) {
      onUpdateSummary({
        margin_type: nextMarginType,
        margin_percentage: nextMarginPct,
        margin_amount: nextMarginAmt,
        gst_percentage: nextGstPct,
        tcs_type: nextTcsType,
        tcs_percentage: nextTcsPct,
        tcs_amount: nextTcsAmt,
        payable_count: nextPayable,
        contingency_percentage: 0.0,
        tds_percentage: 0.0,
      });
    }
  };

  const debouncedPushUpdate = (updatedState) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      pushUpdate(updatedState);
    }, 500);
  };

  const flushUpdate = (updatedState = {}) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    pushUpdate(updatedState);
  };

  const handleMarginTypeToggle = (type) => {
    if (!canEditTrip) return;
    setMarginType(type);
    if (type === 'amount') {
      const amt = (netCost * (activeMarginPercentage / 100)).toFixed(2);
      setMarginAmount(amt);
      flushUpdate({ marginType: type, marginAmount: amt });
    } else {
      const pct = netCost > 0 ? ((activeMarginAmount / netCost) * 100).toFixed(2) : '10.00';
      setMarginPercentage(pct);
      flushUpdate({ marginType: type, marginPercentage: pct });
    }
  };

  const handleTcsTypeToggle = (type) => {
    if (!canEditTrip) return;
    setTcsType(type);
    if (type === 'amount') {
      const amt = (postGstTotal * (activeTcsPercentage / 100)).toFixed(2);
      setTcsAmount(amt);
      flushUpdate({ tcsType: type, tcsAmount: amt });
    } else {
      const pct = postGstTotal > 0 ? ((activeTcsAmount / postGstTotal) * 100).toFixed(2) : '5.00';
      setTcsPercentage(pct);
      flushUpdate({ tcsType: type, tcsPercentage: pct });
    }
  };

  const handleApprovalAction = async (action, customComment = null) => {
    const finalComment = customComment !== null ? customComment : approvalComment;
    setSubmittingAction(true);
    setApprovalFeedback(null);
    try {
      await api.submitApproval(trip.id, {
        action,
        comment: finalComment
      });
      setApprovalComment('');
      setShowChangesModal(false);
      setChangesCommentError(null);
      setApprovalFeedback({ type: 'success', text: `Trip status updated to ${action}.` });
      if (onRefresh) onRefresh();
    } catch (err) {
      setApprovalFeedback({ type: 'error', text: `Approval error: ${err.message}` });
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleRequestChangesOpen = () => {
    setChangesCommentError(null);
    setShowChangesModal(true);
  };

  const handleRequestChangesSubmit = (e) => {
    e.preventDefault();
    if (!approvalComment.trim()) {
      setChangesCommentError('Please enter the specific changes or corrections required.');
      return;
    }
    handleApprovalAction('Changes Requested', approvalComment.trim());
  };

  const downloadExcel = () => {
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

  return (
    <div className="space-y-6">
      
      {/* Main Quotation Sheet Container - Light Theme Architecture matching reference */}
      <div className="bg-white rounded-3xl border border-[#EEE9DF] p-4 sm:p-6 md:p-8 shadow-xs space-y-6 sm:space-y-8">
        
        {/* Top Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#10264B] tracking-tight">
              Commercial quotation & cost summary
            </h2>
            {currency !== 'INR' && (
              <p className="text-xs text-slate-500 mt-1">
                Currency: <strong className="text-amber-800">{currency} ({currencySymbol}) @ ₹{exchangeRate}</strong>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={onPrev}
              className="px-5 py-2 rounded-xl bg-[#FEF9EE] hover:bg-[#FDF3DE] text-slate-700 font-bold text-xs border border-[#F2E8D5] transition-all cursor-pointer"
            >
              Back
            </button>
            <button
              onClick={downloadExcel}
              className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-xs transition-all cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>Export (.xlsx)</span>
            </button>
          </div>
        </div>

        {/* 4-Column Executive Summary KPI Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-1 pb-3">
          
          {/* 1. Final Package Total */}
          <div>
            <span className="text-xs text-slate-400 font-medium block mb-1">
              Final package total
            </span>
            <div className="text-3xl sm:text-4xl font-extrabold text-[#10264B] tracking-tight whitespace-nowrap">
              ₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </div>
            {currency !== 'INR' && (
              <span className="text-[11px] text-slate-400 font-normal block mt-0.5">
                ≈ {currencySymbol} {(grandTotal / exchangeRate).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
              </span>
            )}
          </div>

          {/* 2. Quoted per student / pax (After Tax) */}
          <div>
            <span className="text-xs text-slate-400 font-medium block mb-1">
              {isCommercialOrFit ? 'Cost / paying pax' : 'Cost / student'}
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight whitespace-nowrap">
              ₹{costPerStudentAfterTax.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </div>
            <div className="flex flex-col text-[11px] font-medium mt-0.5 space-y-0.5">
              <span className="text-amber-800 font-semibold">
                Before tax: ₹{costPerStudentBeforeTax.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
              </span>
              <span className="text-slate-400">
                {isDomestic ? 'Incl. GST' : 'Incl. GST & TCS'}
              </span>
            </div>
          </div>

          {/* 3. Paying students / pax */}
          <div>
            <span className="text-xs text-slate-400 font-medium block mb-1">
              {isCommercialOrFit ? 'Paying participants' : 'Paying students'}
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {currentPayableCount}
            </div>
            <span className="text-[11px] text-slate-400 font-normal block mt-0.5">
              {isCommercialOrFit ? 'Tour staff costs absorbed' : 'Faculty & staff costs absorbed'}
            </span>
          </div>

          {/* 4. Net profit */}
          <div>
            <span className="text-xs text-slate-400 font-medium block mb-1">
              Net profit
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold text-emerald-600 tracking-tight whitespace-nowrap">
              ₹{netProfit.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </div>
            <span className="text-[11px] text-emerald-700 font-medium block mt-0.5">
              ₹{profitPerStudent.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} / {isCommercialOrFit ? 'pax' : 'student'}
            </span>
          </div>

        </div>

        {/* Two-Column Structured Flow Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 pt-4 border-t border-slate-100">
          
          {/* LEFT COLUMN: Cost Build-up (Timeline Stepper) */}
          <div className="space-y-6">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Cost build-up
            </h3>

            {/* Stepper container with interconnected line */}
            <div className="relative border-l-2 border-slate-200 ml-2.5 pl-6 space-y-7 pb-2">
              
              {/* Step 1: Total net cost */}
              <div className="relative">
                {/* Node icon */}
                <div className="absolute -left-[31px] top-1 w-3.5 h-3.5 rounded-full border-2 border-slate-400 bg-white" />
                
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="font-bold text-slate-900 text-sm block">
                      Total net cost
                    </span>
                    <span className="text-xs text-slate-500 font-normal block mt-0.5">
                      All inputs from steps 3 to 8, converted to INR
                    </span>
                    {currency !== 'INR' && (
                      <span className="text-[11px] text-amber-800 font-medium block mt-0.5">
                        {currency} {bucketA_FC.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} @ ₹{exchangeRate} + Direct INR ₹{bucketB_INR.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                      </span>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-xs font-semibold text-slate-400 mr-2">₹</span>
                    <span className="font-extrabold text-slate-900 text-base border-b border-slate-300 pb-0.5">
                      {netCost.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </span>
                  </div>
                </div>
              </div>

              {/* Step 2: Company margin */}
              <div className="relative">
                {/* Node icon */}
                <div className="absolute -left-[31px] top-1 w-3.5 h-3.5 rounded-full border-2 border-slate-400 bg-white" />

                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="font-bold text-slate-900 text-sm block">
                      Company margin
                    </span>
                    
                    {/* Toggle Pills: Percent | Amount */}
                    <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg text-xs mt-1.5 border border-slate-200">
                      <button
                        type="button"
                        disabled={!canEditTrip}
                        onClick={() => handleMarginTypeToggle('percentage')}
                        className={`px-2.5 py-0.5 rounded-md font-bold transition-all cursor-pointer disabled:cursor-not-allowed ${
                          marginType === 'percentage'
                            ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        Percent
                      </button>
                      <button
                        type="button"
                        disabled={!canEditTrip}
                        onClick={() => handleMarginTypeToggle('amount')}
                        className={`px-2.5 py-0.5 rounded-md font-bold transition-all cursor-pointer disabled:cursor-not-allowed ${
                          marginType === 'amount'
                            ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        Amount
                      </button>
                    </div>

                    <span className="text-xs text-slate-500 font-normal block mt-1.5">
                      ₹{profitPerStudent.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} per {isCommercialOrFit ? 'paying pax' : 'student'} (margin ÷ {currentPayableCount})
                    </span>
                  </div>

                  <div className="text-right shrink-0 space-y-1">
                    <div className="font-extrabold text-slate-900 text-base">
                      ₹{activeMarginAmount.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </div>
                    
                    {/* Input with underline */}
                    <div className="inline-flex items-center justify-end space-x-1 border-b border-slate-300 pb-0.5">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        disabled={!canEditTrip}
                        value={marginType === 'percentage' ? (marginPercentage !== undefined && marginPercentage !== null ? marginPercentage : '') : (marginAmount !== undefined && marginAmount !== null ? marginAmount : '')}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (marginType === 'percentage') {
                            setMarginPercentage(val);
                            debouncedPushUpdate({ marginPercentage: val });
                          } else {
                            setMarginAmount(val);
                            debouncedPushUpdate({ marginAmount: val });
                          }
                        }}
                        onBlur={() => {
                          if (marginType === 'percentage') {
                            flushUpdate({ marginPercentage });
                          } else {
                            flushUpdate({ marginAmount });
                          }
                        }}
                        className="w-20 text-right font-bold text-slate-800 text-sm bg-transparent focus:outline-none focus:border-amber-500 placeholder:text-slate-300 placeholder:font-normal"
                        placeholder="00.00"
                      />
                      <span className="text-xs font-semibold text-slate-400">
                        {marginType === 'percentage' ? '%' : '₹'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 3: Paying participants */}
              <div className="relative">
                {/* Node icon */}
                <div className="absolute -left-[31px] top-1 w-3.5 h-3.5 rounded-full border-2 border-slate-400 bg-white" />

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <span className="font-bold text-slate-900 text-sm block">
                      {isCommercialOrFit ? 'Paying participants' : 'Paying students'}
                    </span>
                    <span className="text-xs text-slate-500 font-normal block mt-0.5">
                      {isCommercialOrFit 
                        ? 'Every adult & kid is payable (staff absorbed)' 
                        : 'Only students are payable (faculty & staff absorbed)'}
                    </span>
                    {trip?.participants?.foc_count > 0 && (
                      <span className="text-[11px] text-emerald-700 font-semibold block mt-0.5">
                        • {trip.participants.foc_count} FOC complimentary hotel accommodation applied
                      </span>
                    )}
                  </div>

                  <div className="text-right shrink-0 border-b border-slate-300 pb-0.5">
                    <input
                      type="number"
                      min="1"
                      disabled={!canEditTrip}
                      value={payingStudents !== undefined && payingStudents !== null ? payingStudents : ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPayingStudents(val);
                        debouncedPushUpdate({ payingStudents: val });
                      }}
                      onBlur={() => flushUpdate({ payingStudents })}
                      className="w-16 text-right font-bold text-slate-800 text-sm bg-transparent focus:outline-none focus:border-amber-500 placeholder:text-slate-300 placeholder:font-normal"
                      placeholder="00.00"
                    />
                  </div>
                </div>
              </div>

              {/* Step 4: Quoted cost before tax (Solid Yellow Highlight Node) */}
              <div className="relative pt-1">
                {/* Highlighted Yellow Node */}
                <div className="absolute -left-[31px] top-2 w-3.5 h-3.5 rounded-full bg-[#EAB308] border-2 border-white ring-2 ring-[#EAB308]" />

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <span className="font-extrabold text-slate-900 text-sm block">
                      Quoted cost before tax
                    </span>
                    <span className="text-xs text-slate-500 font-normal block mt-0.5">
                      Net cost + margin
                    </span>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-black text-slate-900 text-xl tracking-tight">
                      ₹{quotedCost.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </span>
                  </div>
                </div>
              </div>

              {/* Step 5: Price per person before tax */}
              <div className="relative pt-1">
                {/* Node icon */}
                <div className="absolute -left-[31px] top-1.5 w-3.5 h-3.5 rounded-full border-2 border-amber-500 bg-amber-50" />

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <span className="font-bold text-slate-900 text-sm block">
                      {isCommercialOrFit ? 'Cost per paying pax (before margin & tax)' : 'Cost per student (before margin & tax)'}
                    </span>
                    <span className="text-xs text-slate-500 font-normal block mt-0.5">
                      Net cost ÷ {currentPayableCount} {isCommercialOrFit ? 'paying pax' : 'students'} (pure net cost)
                    </span>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-bold text-amber-900 text-base">
                      ₹{costPerStudentBeforeTax.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </span>
                    <span className="text-[11px] text-slate-400 font-medium block">
                      / {isCommercialOrFit ? 'pax' : 'student'} (excl. tax)
                    </span>
                  </div>
                </div>
              </div>

            </div>
          </div>

          {/* RIGHT COLUMN: Taxes & Additions */}
          <div className="space-y-6">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Taxes & additions
            </h3>

            {/* Stepper container with interconnected line */}
            <div className="relative border-l-2 border-slate-200 ml-2.5 pl-6 space-y-7 pb-2">
              
              {/* Step 1: GST */}
              <div className="relative">
                {/* Node icon */}
                <div className="absolute -left-[31px] top-1 w-3.5 h-3.5 rounded-full border-2 border-slate-400 bg-white" />

                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="font-bold text-slate-900 text-sm block">
                      GST
                    </span>
                    <span className="text-xs text-slate-500 font-normal block mt-0.5">
                      On quoted cost
                    </span>
                  </div>

                  <div className="text-right shrink-0 space-y-1">
                    <div className="font-extrabold text-slate-900 text-base">
                      ₹{activeGstAmount.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </div>
                    
                    {/* Underline input for GST % */}
                    <div className="inline-flex items-center justify-end space-x-1 border-b border-slate-300 pb-0.5">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        disabled={!canEditTrip}
                        value={gstPercentage !== undefined && gstPercentage !== null ? gstPercentage : ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setGstPercentage(val);
                          debouncedPushUpdate({ gstPercentage: val });
                        }}
                        onBlur={() => flushUpdate({ gstPercentage })}
                        className="w-16 text-right font-bold text-slate-800 text-sm bg-transparent focus:outline-none placeholder:text-slate-300 placeholder:font-normal"
                        placeholder="00.00"
                      />
                      <span className="text-xs font-semibold text-slate-400">%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 2: Subtotal after GST */}
              <div className="relative">
                {/* Node icon */}
                <div className="absolute -left-[31px] top-1 w-3.5 h-3.5 rounded-full border-2 border-slate-400 bg-white" />

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <span className="font-bold text-slate-900 text-sm block">
                      Subtotal after GST
                    </span>
                    <span className="text-xs text-slate-500 font-normal block mt-0.5">
                      Quoted cost + GST
                    </span>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-black text-slate-900 text-lg">
                      ₹{postGstTotal.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </span>
                  </div>
                </div>
              </div>

              {/* Step 3: TCS (international) */}
              <div className="relative">
                {/* Node icon */}
                <div className="absolute -left-[31px] top-1 w-3.5 h-3.5 rounded-full border-2 border-slate-400 bg-white" />

                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-slate-900 text-sm block">
                        TCS {isDomestic ? '(domestic: exempt)' : '(international)'}
                      </span>
                    </div>

                    {!isDomestic && (
                      <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg text-xs mt-1.5 border border-slate-200">
                        <button
                          type="button"
                          disabled={!canEditTrip}
                          onClick={() => handleTcsTypeToggle('percentage')}
                          className={`px-2 py-0.5 rounded-md font-bold transition-all cursor-pointer disabled:cursor-not-allowed ${
                            tcsType === 'percentage'
                              ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          Percent
                        </button>
                        <button
                          type="button"
                          disabled={!canEditTrip}
                          onClick={() => handleTcsTypeToggle('amount')}
                          className={`px-2 py-0.5 rounded-md font-bold transition-all cursor-pointer disabled:cursor-not-allowed ${
                            tcsType === 'amount'
                              ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          Amount
                        </button>
                      </div>
                    )}

                    <span className="text-xs text-slate-500 font-normal block mt-1.5">
                      {isDomestic ? 'TCS is ₹0 for domestic packages' : 'On quoted cost + GST'}
                    </span>
                  </div>

                  <div className="text-right shrink-0 space-y-1">
                    <div className="font-extrabold text-slate-900 text-base">
                      + ₹{activeTcsAmount.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </div>

                    {!isDomestic && (
                      <div className="inline-flex items-center justify-end space-x-1 border-b border-slate-300 pb-0.5">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          disabled={!canEditTrip}
                          value={tcsType === 'percentage' ? (tcsPercentage !== undefined && tcsPercentage !== null ? tcsPercentage : '') : (tcsAmount !== undefined && tcsAmount !== null ? tcsAmount : '')}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (tcsType === 'percentage') {
                              setTcsPercentage(val);
                              debouncedPushUpdate({ tcsPercentage: val });
                            } else {
                              setTcsAmount(val);
                              debouncedPushUpdate({ tcsAmount: val });
                            }
                          }}
                          onBlur={() => {
                            if (tcsType === 'percentage') {
                              flushUpdate({ tcsPercentage });
                            } else {
                              flushUpdate({ tcsAmount });
                            }
                          }}
                          className="w-16 text-right font-bold text-slate-800 text-sm bg-transparent focus:outline-none placeholder:text-slate-300 placeholder:font-normal"
                          placeholder="00.00"
                        />
                        <span className="text-xs font-semibold text-slate-400">
                          {tcsType === 'percentage' ? '%' : '₹'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

            </div>

            {/* Bottom Grand Total Card (Dark Luxury Hero Card matching reference) */}
            <div className="rounded-2xl bg-[#10264B] p-4 sm:p-5 text-white space-y-3.5 shadow-md mt-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#FACC15] block">
                    Grand total (after tax)
                  </span>
                  <span className="text-[11px] text-slate-300 font-medium block mt-0.5">
                    Quoted cost + GST {isDomestic ? '' : '+ TCS'}
                  </span>
                </div>
                <span
                  className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight cursor-help"
                  title={`${Math.round(quotedCost).toLocaleString('en-IN')} + ${Math.round(activeGstAmount).toLocaleString('en-IN')}${isDomestic ? '' : ` + ${Math.round(activeTcsAmount).toLocaleString('en-IN')}`} = ₹${Math.round(grandTotal).toLocaleString('en-IN')}`}
                >
                  ₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                </span>
              </div>

              {/* Price Per Person Breakdown (Before Tax & After Tax) */}
              <div className="pt-3 border-t border-slate-700/70 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-semibold flex items-center space-x-1">
                    <span>{isCommercialOrFit ? 'Cost per paying pax (before margin & tax)' : 'Cost per student (before margin & tax)'}</span>
                  </span>
                  <span
                    className="font-bold text-white text-base cursor-help"
                    title={`${Math.round(netCost).toLocaleString('en-IN')} ÷ ${currentPayableCount} = ₹${Math.round(costPerStudentBeforeTax).toLocaleString('en-IN')}`}
                  >
                    ₹{costPerStudentBeforeTax.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#FACC15] font-bold flex items-center space-x-1">
                    <span>{isCommercialOrFit ? 'Price per paying pax (after tax)' : 'Price per student (after tax)'}</span>
                    <span className="text-[10px] text-amber-200 font-mono">({currentPayableCount} pax)</span>
                  </span>
                  <span className="font-black text-[#FACC15] text-lg">
                    ₹{costPerStudentAfterTax.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                  </span>
                </div>
              </div>
            </div>

          </div>

        </div>

      </div>

      {/* Approvals & Governance Card */}
      <div className="bg-white rounded-3xl border border-[#EEE9DF] p-6 sm:p-7 shadow-xs space-y-4">
        <h3 className="font-serif text-lg font-bold text-[#10264B]">Trip Approval Workflow</h3>
        <p className="text-xs text-slate-500">
          {isSuperAdmin
            ? "Super Admin review: inspect the trip cost estimation and either Approve or Request Changes with mandatory feedback."
            : hasEditPermission
              ? "When your cost estimation is ready, click Request Approval to notify Super Admin by email."
              : "View-only access: only Super Admin or assigned editors can submit this trip for approval."}
        </p>

        {trip?.status === 'Approved' && canEditTrip && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-[11px] font-medium text-amber-900">
            Note: Modifying an Approved trip invalidates its previous approval and returns status to Draft for fresh resubmission.
          </div>
        )}

        <div className="space-y-3">
          {isSuperAdmin && (
            <textarea
              rows="2"
              value={approvalComment}
              onChange={(e) => {
                setApprovalComment(e.target.value);
                if (changesCommentError) setChangesCommentError(null);
              }}
              placeholder="Optional remarks for Approve, or mandatory corrections if requesting changes..."
              className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
            />
          )}

          <div className="flex flex-wrap items-center gap-3">
            {/* Operator Request Approval (only operators with editing access when Draft or Changes Requested) */}
            {!isSuperAdmin && hasEditPermission && (trip?.status === 'Draft' || trip?.status === 'Changes Requested') && (
              <button
                type="button"
                disabled={submittingAction}
                onClick={() => handleApprovalAction('Pending Approval')}
                className="flex items-center space-x-2 px-6 py-2.5 rounded-2xl bg-[#FACC15] hover:bg-[#EAB308] text-slate-900 font-bold text-xs shadow-sm transition-all cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{trip?.status === 'Changes Requested' ? 'Resubmit – Request Approval' : 'Request Approval'}</span>
              </button>
            )}

            {/* Status Feedback for Operators */}
            {!isSuperAdmin && !hasEditPermission && (
              <div className="flex items-center space-x-2 px-4 py-2.5 rounded-2xl bg-slate-100 border border-slate-200 text-slate-700 font-semibold text-xs">
                <span>View-Only Access · Cannot request approval</span>
              </div>
            )}

            {!isSuperAdmin && trip?.status === 'Pending Approval' && (
              <div className="flex items-center space-x-2 px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 font-bold text-xs shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                <span>Pending Approval · Awaiting Super Admin Review</span>
              </div>
            )}

            {!isSuperAdmin && trip?.status === 'Approved' && (
              <div className="flex items-center space-x-2 px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-xs shadow-2xs">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span>Approved by Super Admin</span>
              </div>
            )}

            {/* Super Admin Actions: Approve & Request Changes */}
            {isSuperAdmin && (
              <>
                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={() => handleApprovalAction('Approved')}
                  className="flex items-center space-x-2 px-6 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>Approve</span>
                </button>

                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={handleRequestChangesOpen}
                  className="flex items-center space-x-2 px-6 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Request Changes</span>
                </button>
              </>
            )}
          </div>
        </div>

        {approvalFeedback && (
          <div className={`px-4 py-2.5 rounded-2xl text-xs font-medium border ${
            approvalFeedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}>
            {approvalFeedback.text}
          </div>
        )}

        {/* Mandatory Request Changes Modal */}
        {showChangesModal && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <form
              onSubmit={handleRequestChangesSubmit}
              className="bg-white rounded-3xl border border-[#EEE9DF] max-w-lg w-full p-6 shadow-xl space-y-4"
            >
              <div>
                <h4 className="font-serif text-xl font-bold text-[#10264B]">Request Changes</h4>
                <p className="text-xs text-slate-500 mt-1">
                  Specify the required changes or corrections. These comments will be emailed directly to the operator.
                </p>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Required Changes / Comments <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows="4"
                  required
                  autoFocus
                  value={approvalComment}
                  onChange={(e) => {
                    setApprovalComment(e.target.value);
                    if (changesCommentError) setChangesCommentError(null);
                  }}
                  placeholder="Enter specific changes or corrections required..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                />
                {changesCommentError && (
                  <p className="text-xs text-red-600 font-medium mt-1">{changesCommentError}</p>
                )}
              </div>
              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowChangesModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-xs cursor-pointer"
                >
                  {submittingAction ? 'Submitting...' : 'Submit Change Request'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Approval History Table */}
        {trip?.approvals && trip.approvals.length > 0 && (
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <h5 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Approval History</h5>
            <div className="bg-white rounded-2xl border border-[#EEE9DF] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm min-w-[640px]">
                  <thead className="bg-[#FAF8F5] border-b border-[#EEE9DF] text-xs font-bold text-slate-700 uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3">Timestamp</th>
                      <th className="px-4 py-3">Submitted By</th>
                      <th className="px-4 py-3">Reviewed By</th>
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">Comments</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[...trip.approvals]
                      .sort((a, b) => {
                        const ta = new Date(a.reviewed_at || a.submitted_at || a.created_at || 0).getTime();
                        const tb = new Date(b.reviewed_at || b.submitted_at || b.created_at || 0).getTime();
                        if (tb !== ta) return tb - ta;
                        return (b.id || 0) - (a.id || 0);
                      })
                      .map((appr) => {
                        const ts = appr.reviewed_at || appr.submitted_at || appr.created_at;
                        return (
                          <tr key={appr.id} className="hover:bg-slate-50/60 transition-all text-xs">
                            <td className="px-4 py-3 text-slate-500 font-mono whitespace-nowrap">
                              {ts ? new Date(ts).toLocaleString() : '-'}
                            </td>
                            <td className="px-4 py-3 font-semibold text-slate-800 whitespace-nowrap">
                              {appr.submitted_by?.email || appr.submitted_by?.full_name || trip?.created_by?.full_name || 'Operator'}
                            </td>
                            <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                              {appr.reviewed_by ? (appr.reviewed_by.email || appr.reviewed_by.full_name) : '-'}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className={`font-bold ${
                                appr.action === 'Approved' ? 'text-emerald-700' :
                                appr.action === 'Changes Requested' ? 'text-orange-700' :
                                'text-amber-700'
                              }`}>
                                {appr.action}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-slate-600">
                              {appr.comment ? `"${appr.comment}"` : '-'}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

      </div>

      {/* Back button */}
      <div className="flex justify-start">
        <button
          type="button"
          onClick={onPrev}
          className="flex items-center space-x-2 px-5 py-2.5 rounded-2xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-sm transition-all cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Overheads</span>
        </button>
      </div>

    </div>
  );
}
