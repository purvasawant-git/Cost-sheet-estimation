import React, { useState, useEffect } from 'react';
import { ChevronDown, ArrowRight, ArrowLeft } from 'lucide-react';

export default function Step3Participants({ trip, onSave, onNext, onPrev }) {
  // Check if trip is a Commercial or FIT Trip
  const tripTypeName = trip?.trip_type?.name?.toLowerCase() || trip?.type?.name?.toLowerCase() || '';
  const isCommercialOrFit = 
    tripTypeName.includes('commercial') ||
    tripTypeName.includes('fit') ||
    trip?.type_id === 2 ||
    trip?.type_id === 3;

  // Main form state
  const [formData, setFormData] = useState({
    girls_count: trip?.participants?.girls_count ?? 0,
    boys_count: trip?.participants?.boys_count ?? 0,
    girls_room_type: trip?.participants?.girls_room_type || trip?.participants?.student_room_type || 'Triple',
    boys_room_type: trip?.participants?.boys_room_type || trip?.participants?.student_room_type || 'Triple',
    girls_remainder_mode: trip?.participants?.allocation_details?.girls_remainder_mode || 'optimized',
    boys_remainder_mode: trip?.participants?.allocation_details?.boys_remainder_mode || 'optimized',

    female_faculty_count: trip?.participants?.female_faculty_count ?? 0,
    male_faculty_count: trip?.participants?.male_faculty_count ?? 0,
    female_faculty_room_type: trip?.participants?.female_faculty_room_type || trip?.participants?.faculty_room_type || 'Double',
    male_faculty_room_type: trip?.participants?.male_faculty_room_type || trip?.participants?.faculty_room_type || 'Double',
    female_faculty_remainder_mode: trip?.participants?.allocation_details?.female_faculty_remainder_mode || 'single',
    male_faculty_remainder_mode: trip?.participants?.allocation_details?.male_faculty_remainder_mode || 'single',

    female_staff_count: trip?.participants?.female_staff_count !== undefined 
      ? trip.participants.female_staff_count 
      : (trip?.participants?.tour_managers_count ?? 0),
    male_staff_count: trip?.participants?.male_staff_count !== undefined 
      ? trip.participants.male_staff_count 
      : (trip?.participants?.local_guides_count ?? 0),
    female_staff_room_type: trip?.participants?.female_staff_room_type || trip?.participants?.staff_room_type || 'Single',
    male_staff_room_type: trip?.participants?.male_staff_room_type || trip?.participants?.staff_room_type || 'Single',
    female_staff_remainder_mode: trip?.participants?.allocation_details?.female_staff_remainder_mode || 'single',
    male_staff_remainder_mode: trip?.participants?.allocation_details?.male_staff_remainder_mode || 'single',
    foc_count: trip?.participants?.foc_count ?? 0,
    foc_room_type: trip?.participants?.foc_room_type || 'Single',
  });

  // Sync state if trip prop updates
  useEffect(() => {
    if (trip?.participants) {
      const p = trip.participants;
      const details = p.allocation_details || {};
      setFormData(prev => ({
        ...prev,
        girls_count: p.girls_count ?? prev.girls_count,
        boys_count: p.boys_count ?? prev.boys_count,
        girls_room_type: p.girls_room_type || p.student_room_type || prev.girls_room_type,
        boys_room_type: p.boys_room_type || p.student_room_type || prev.boys_room_type,
        girls_remainder_mode: details.girls_remainder_mode || prev.girls_remainder_mode,
        boys_remainder_mode: details.boys_remainder_mode || prev.boys_remainder_mode,

        female_faculty_count: p.female_faculty_count ?? prev.female_faculty_count,
        male_faculty_count: p.male_faculty_count ?? prev.male_faculty_count,
        female_faculty_room_type: p.female_faculty_room_type || p.faculty_room_type || prev.female_faculty_room_type,
        male_faculty_room_type: p.male_faculty_room_type || p.faculty_room_type || prev.male_faculty_room_type,
        female_faculty_remainder_mode: details.female_faculty_remainder_mode || prev.female_faculty_remainder_mode,
        male_faculty_remainder_mode: details.male_faculty_remainder_mode || prev.male_faculty_remainder_mode,

        female_staff_count: p.female_staff_count ?? prev.female_staff_count,
        male_staff_count: p.male_staff_count ?? prev.male_staff_count,
        female_staff_room_type: p.female_staff_room_type || p.staff_room_type || prev.female_staff_room_type,
        male_staff_room_type: p.male_staff_room_type || p.staff_room_type || prev.male_staff_room_type,
        female_staff_remainder_mode: details.female_staff_remainder_mode || prev.female_staff_remainder_mode,
        male_staff_remainder_mode: details.male_staff_remainder_mode || prev.male_staff_remainder_mode,
        foc_count: p.foc_count ?? prev.foc_count,
        foc_room_type: p.foc_room_type || prev.foc_room_type || 'Single',
      }));
    }
  }, [trip]);

  // Capacity mapping helper
  const getCapacity = (roomType) => {
    if (roomType === 'Single') return 1;
    if (roomType === 'Double') return 2;
    if (roomType === 'Triple') return 3;
    return 2;
  };

  // Remainder options helper for the select dropdown
  const getRemainderOptions = (capacity, remainder, count) => {
    if (capacity === 2 && remainder === 1) {
      const opts = [{ value: 'single', label: '1 Single Room' }];
      if (count >= 2) {
        opts.unshift({ value: 'upgrade_triple', label: '1 Triple Room (extra bed, no singles)' });
      }
      opts.push({ value: 'extra_double', label: '1 Double Room (vacant bed)' });
      return opts;
    }
    if (capacity === 3 && remainder === 1) {
      const opts = [];
      if (count >= 4) {
        opts.push({ value: 'optimized', label: '2 Double Rooms (no singles)' });
      }
      opts.push({ value: 'single', label: '1 Single Room' });
      opts.push({ value: 'extra_triple', label: '1 Triple Room (vacant beds)' });
      return opts;
    }
    if (capacity === 3 && remainder === 2) {
      return [
        { value: 'optimized', label: '1 Double Room (no singles)' },
        { value: 'single', label: '2 Single Rooms' },
        { value: 'extra_triple', label: '1 Triple Room (vacant bed)' },
      ];
    }
    return [];
  };

  // Helper to resolve the active, valid remainder mode immediately
  const getEffectiveRemainderMode = (capacity, remainder, count, requestedMode) => {
    const options = getRemainderOptions(capacity, remainder, count);
    if (!options || options.length === 0) return 'single';
    if (options.some(opt => opt.value === requestedMode)) {
      return requestedMode;
    }
    // For Double bed with 1 remainder pax:
    // If requestedMode is 'optimized' or not recognized, the default no-singles PNC option is 'upgrade_triple' (if count >= 2)
    if (capacity === 2 && remainder === 1 && count >= 2) {
      return 'upgrade_triple';
    }
    // Default to the first (recommended) option in the list
    return options[0].value;
  };

  /**
   * Deterministic PNC calculator for a single group with remainder options
   */
  const calculateGroupAllocation = (count, roomType, remainderMode) => {
    const N = Math.max(0, parseInt(count) || 0);
    const capacity = getCapacity(roomType);

    if (N === 0) {
      return {
        single: 0,
        double: 0,
        triple: 0,
        totalRooms: 0,
        remainder: 0,
        textDescription: '0 Rooms'
      };
    }

    // 1. Single Bed
    if (capacity === 1) {
      return {
        single: N,
        double: 0,
        triple: 0,
        totalRooms: N,
        remainder: 0,
        textDescription: `${N} Single Room${N > 1 ? 's' : ''}`
      };
    }

    const rem = N % capacity;
    const effectiveRemainderMode = rem > 0
      ? getEffectiveRemainderMode(capacity, rem, N, remainderMode)
      : remainderMode;

    // 2. Double Bed (capacity = 2)
    if (capacity === 2) {
      const fullDoubles = Math.floor(N / 2);

      if (rem === 0) {
        return {
          single: 0,
          double: fullDoubles,
          triple: 0,
          totalRooms: fullDoubles,
          remainder: 0,
          textDescription: `${fullDoubles} Double Room${fullDoubles > 1 ? 's' : ''}`
        };
      }

      // Remainder == 1
      if (effectiveRemainderMode === 'upgrade_triple' && fullDoubles >= 1) {
        const d = fullDoubles - 1;
        const t = 1;
        return {
          single: 0,
          double: d,
          triple: t,
          totalRooms: d + t,
          remainder: 1,
          textDescription: `${d > 0 ? `${d} Double + ` : ''}1 Triple (no singles)`
        };
      } else if (effectiveRemainderMode === 'extra_double') {
        const d = fullDoubles + 1;
        return {
          single: 0,
          double: d,
          triple: 0,
          totalRooms: d,
          remainder: 1,
          textDescription: `${d} Double Rooms (1 vacant bed)`
        };
      } else {
        // Default: fullDoubles doubles + 1 single
        return {
          single: 1,
          double: fullDoubles,
          triple: 0,
          totalRooms: fullDoubles + 1,
          remainder: 1,
          textDescription: `${fullDoubles > 0 ? `${fullDoubles} Double + ` : ''}1 Single`
        };
      }
    }

    // 3. Triple Bed (capacity = 3)
    if (capacity === 3) {
      const fullTriples = Math.floor(N / 3);

      if (rem === 0) {
        return {
          single: 0,
          double: 0,
          triple: fullTriples,
          totalRooms: fullTriples,
          remainder: 0,
          textDescription: `${fullTriples} Triple Room${fullTriples > 1 ? 's' : ''}`
        };
      }

      if (rem === 1) {
        if (effectiveRemainderMode === 'single') {
          return {
            single: 1,
            double: 0,
            triple: fullTriples,
            totalRooms: fullTriples + 1,
            remainder: 1,
            textDescription: `${fullTriples > 0 ? `${fullTriples} Triple + ` : ''}1 Single`
          };
        } else if (effectiveRemainderMode === 'extra_triple') {
          return {
            single: 0,
            double: 0,
            triple: fullTriples + 1,
            totalRooms: fullTriples + 1,
            remainder: 1,
            textDescription: `${fullTriples + 1} Triple Rooms (2 vacant beds)`
          };
        } else {
          // Optimized PNC: 2 Double rooms (no singles) if N >= 4
          if (N >= 4) {
            const t = Math.floor((N - 4) / 3);
            return {
              single: 0,
              double: 2,
              triple: t,
              totalRooms: t + 2,
              remainder: 1,
              textDescription: `${t > 0 ? `${t} Triple + ` : ''}2 Double (no singles)`
            };
          } else {
            return {
              single: 1,
              double: 0,
              triple: 0,
              totalRooms: 1,
              remainder: 1,
              textDescription: `1 Single Room`
            };
          }
        }
      }

      if (rem === 2) {
        if (effectiveRemainderMode === 'single') {
          return {
            single: 2,
            double: 0,
            triple: fullTriples,
            totalRooms: fullTriples + 2,
            remainder: 2,
            textDescription: `${fullTriples > 0 ? `${fullTriples} Triple + ` : ''}2 Single`
          };
        } else if (effectiveRemainderMode === 'extra_triple') {
          return {
            single: 0,
            double: 0,
            triple: fullTriples + 1,
            totalRooms: fullTriples + 1,
            remainder: 2,
            textDescription: `${fullTriples + 1} Triple Rooms (1 vacant bed)`
          };
        } else {
          // Optimized PNC: 1 Double room for the 2 remaining
          return {
            single: 0,
            double: 1,
            triple: fullTriples,
            totalRooms: fullTriples + 1,
            remainder: 2,
            textDescription: `${fullTriples > 0 ? `${fullTriples} Triple + ` : ''}1 Double (no singles)`
          };
        }
      }
    }

    return {
      single: 0,
      double: 0,
      triple: 0,
      totalRooms: 0,
      remainder: 0,
      textDescription: '0 Rooms'
    };
  };

  // Calculate individual category allocations dynamically
  const girlsAlloc = calculateGroupAllocation(formData.girls_count, formData.girls_room_type, formData.girls_remainder_mode);
  const boysAlloc = calculateGroupAllocation(formData.boys_count, formData.boys_room_type, formData.boys_remainder_mode);

  const femaleFacAlloc = calculateGroupAllocation(formData.female_faculty_count, formData.female_faculty_room_type, formData.female_faculty_remainder_mode);
  const maleFacAlloc = calculateGroupAllocation(formData.male_faculty_count, formData.male_faculty_room_type, formData.male_faculty_remainder_mode);

  const femaleStaffAlloc = calculateGroupAllocation(formData.female_staff_count, formData.female_staff_room_type, formData.female_staff_remainder_mode);
  const maleStaffAlloc = calculateGroupAllocation(formData.male_staff_count, formData.male_staff_room_type, formData.male_staff_remainder_mode);

  // Group Totals
  const totalStudents = Number(formData.girls_count || 0) + Number(formData.boys_count || 0);
  const totalFaculty = Number(formData.female_faculty_count || 0) + Number(formData.male_faculty_count || 0);
  const totalStaff = Number(formData.female_staff_count || 0) + Number(formData.male_staff_count || 0);
  const grandTotalPax = totalStudents + totalFaculty + totalStaff;

  // Aggregated Room Totals across all individual categories
  const aggSingle = girlsAlloc.single + boysAlloc.single + femaleFacAlloc.single + maleFacAlloc.single + femaleStaffAlloc.single + maleStaffAlloc.single;
  const aggDouble = girlsAlloc.double + boysAlloc.double + femaleFacAlloc.double + maleFacAlloc.double + femaleStaffAlloc.double + maleStaffAlloc.double;
  const aggTriple = girlsAlloc.triple + boysAlloc.triple + femaleFacAlloc.triple + maleFacAlloc.triple + femaleStaffAlloc.triple + maleStaffAlloc.triple;
  const aggTotalRooms = aggSingle + aggDouble + aggTriple;

  const handleFieldChange = (field, val) => {
    setFormData(prev => ({ ...prev, [field]: val }));
  };

  const handleNumberChange = (countField, roomTypeField, remainderModeField, val) => {
    const num = val === '' ? '' : Math.max(0, parseInt(val) || 0);
    const cap = getCapacity(formData[roomTypeField]);
    const rem = cap > 0 && num !== '' ? (num % cap) : 0;
    const newMode = getEffectiveRemainderMode(cap, rem, num === '' ? 0 : num, formData[remainderModeField]);
    setFormData(prev => ({
      ...prev,
      [countField]: num,
      [remainderModeField]: newMode
    }));
  };

  const handleRoomTypeClick = (roomTypeField, remainderModeField, countVal, newRoomType) => {
    const newCap = getCapacity(newRoomType);
    const count = Number(countVal || 0);
    const newRem = newCap > 0 ? (count % newCap) : 0;
    const newDefaultRemainder = getEffectiveRemainderMode(newCap, newRem, count, formData[remainderModeField]);
    setFormData(prev => ({
      ...prev,
      [roomTypeField]: newRoomType,
      [remainderModeField]: newDefaultRemainder
    }));
  };

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (onSave) {
        await onSave({
          girls_count: parseInt(formData.girls_count) || 0,
          boys_count: parseInt(formData.boys_count) || 0,
          student_room_type: formData.girls_room_type,
          girls_room_type: formData.girls_room_type,
          boys_room_type: formData.boys_room_type,

          female_faculty_count: parseInt(formData.female_faculty_count) || 0,
          male_faculty_count: parseInt(formData.male_faculty_count) || 0,
          faculty_room_type: formData.female_faculty_room_type,
          female_faculty_room_type: formData.female_faculty_room_type,
          male_faculty_room_type: formData.male_faculty_room_type,

          female_staff_count: parseInt(formData.female_staff_count) || 0,
          male_staff_count: parseInt(formData.male_staff_count) || 0,
          staff_room_type: formData.female_staff_room_type,
          female_staff_room_type: formData.female_staff_room_type,
          male_staff_room_type: formData.male_staff_room_type,

          tour_managers_count: parseInt(formData.female_staff_count) || 0,
          local_guides_count: parseInt(formData.male_staff_count) || 0,
          foc_count: parseInt(formData.foc_count) || 0,
          foc_room_type: formData.foc_room_type || 'Single',

          allocation_details: {
            foc_count: parseInt(formData.foc_count) || 0,
            foc_room_type: formData.foc_room_type || 'Single',
            girls_remainder_mode: formData.girls_remainder_mode,
            boys_remainder_mode: formData.boys_remainder_mode,
            female_faculty_remainder_mode: formData.female_faculty_remainder_mode,
            male_faculty_remainder_mode: formData.male_faculty_remainder_mode,
            female_staff_remainder_mode: formData.female_staff_remainder_mode,
            male_staff_remainder_mode: formData.male_staff_remainder_mode,
            aggregated: {
              single: aggSingle,
              double: aggDouble,
              triple: aggTriple,
              total_rooms: aggTotalRooms
            }
          }
        });
      }
      if (onNext) onNext();
    } catch (err) {
      console.error("Save error:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * Helper component rendering one of the 6 cards exactly matching the screenshot
   */
  const renderCard = ({
    title,
    subtitle,
    countField,
    countVal,
    roomTypeField,
    roomTypeVal,
    remainderModeField,
    remainderModeVal,
    alloc
  }) => {
    const capacity = getCapacity(roomTypeVal);
    const count = Number(countVal || 0);
    const remainder = count % capacity;
    const options = getRemainderOptions(capacity, remainder, count);
    const effectiveRemainderMode = getEffectiveRemainderMode(capacity, remainder, count, remainderModeVal);

    return (
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4 shadow-2xs hover:border-amber-300 transition-all flex flex-col justify-between">
        
        <div className="space-y-4">
          {/* Top Row: Title & Subtitle on left, Count input on right */}
          <div className="flex items-start justify-between">
            <div>
              <h4 className="font-bold text-slate-900 text-sm tracking-tight">{title}</h4>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mt-0.5">
                {subtitle}
              </span>
            </div>
            <input
              type="number"
              min="0"
              placeholder="00.00"
              value={countVal !== undefined && countVal !== null && countVal !== '' && countVal !== 0 ? countVal : ''}
              onChange={(e) => handleNumberChange(countField, roomTypeField, remainderModeField, e.target.value)}
              className="w-16 text-center px-2 py-1.5 rounded-xl border border-slate-300 font-bold text-slate-800 text-sm bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
            />
          </div>

          {/* Middle Row: Triple | Double | Single Pills */}
          <div className="flex space-x-1.5">
            {['Triple', 'Double', 'Single'].map((type) => {
              const isSelected = roomTypeVal === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => handleRoomTypeClick(roomTypeField, remainderModeField, countVal, type)}
                  className={`px-3 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#FEF08A] text-slate-900 border-[#FACC15] shadow-2xs font-bold'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {type}
                </button>
              );
            })}
          </div>

          {/* Rooms Box */}
          <div className="bg-[#FFFDF5] border border-[#FDE68A] rounded-xl p-3 space-y-0.5">
            <div className="text-xs text-slate-700">
              <strong className="text-base font-black text-slate-900 mr-1">{alloc.totalRooms}</strong>
              <span className="font-medium text-slate-600">rooms · {capacity} / room</span>
            </div>
            <div className="text-xs text-slate-500 font-medium">
              {alloc.textDescription}
            </div>
          </div>
        </div>

        {/* Decide Dropdown (only if count > 0, remainder > 0 and capacity > 1) */}
        {count > 0 && remainder > 0 && capacity > 1 && options.length > 0 ? (
          <div className="relative pt-1">
            <select
              value={effectiveRemainderMode}
              onChange={(e) => handleFieldChange(remainderModeField, e.target.value)}
              className="w-full appearance-none bg-[#FEF9C3] hover:bg-[#FEF08A] border border-[#FDE68A] text-slate-800 text-xs font-semibold rounded-xl px-3 py-2 pr-7 focus:outline-none focus:ring-1 focus:ring-amber-400 cursor-pointer transition-all"
            >
              {options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Decide: {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-600 absolute right-2.5 top-4 pointer-events-none" />
          </div>
        ) : (
          <div className="h-2"></div>
        )}

      </div>
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      
      {/* Header Bar matching layout */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-amber-800 uppercase tracking-wider mb-0.5">
            STEP 2 · PARTICIPANTS & ROSTER
          </div>
          <p className="text-xs text-slate-500 font-medium">
            Strict gender & role segregated PNC allocation · {grandTotalPax} pax total
            <span className="mx-1.5 text-slate-300">•</span>
            {isCommercialOrFit ? (
              <span className="font-semibold text-emerald-700">{totalStudents + totalFaculty} Paying Pax (Kids & Adults) · {totalStaff} Staff (Absorbed)</span>
            ) : (
              <span className="font-semibold text-amber-800">{totalStudents} Paying Students · {totalFaculty + totalStaff} Faculty & Staff (Absorbed)</span>
            )}
            {Number(formData.foc_count || 0) > 0 && (
              <span className="font-semibold text-emerald-700 ml-1.5">• {formData.foc_count} FOC (Free Accommodation)</span>
            )}
          </p>
        </div>

        <div className="flex items-center space-x-3">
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

      {/* 6 Cards in 2 rows of 3 columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        
        {/* Card 1: Girls */}
        {renderCard({
          title: 'Girls',
          subtitle: isCommercialOrFit ? 'PAYING KIDS / YOUTH' : 'PAYING STUDENTS',
          countField: 'girls_count',
          countVal: formData.girls_count,
          roomTypeField: 'girls_room_type',
          roomTypeVal: formData.girls_room_type,
          remainderModeField: 'girls_remainder_mode',
          remainderModeVal: formData.girls_remainder_mode,
          alloc: girlsAlloc,
        })}

        {/* Card 2: Boys */}
        {renderCard({
          title: 'Boys',
          subtitle: isCommercialOrFit ? 'PAYING KIDS / YOUTH' : 'PAYING STUDENTS',
          countField: 'boys_count',
          countVal: formData.boys_count,
          roomTypeField: 'boys_room_type',
          roomTypeVal: formData.boys_room_type,
          remainderModeField: 'boys_remainder_mode',
          remainderModeVal: formData.boys_remainder_mode,
          alloc: boysAlloc,
        })}

        {/* Card 3: Female faculty / Adult female */}
        {renderCard({
          title: isCommercialOrFit ? 'Adult female' : 'Female faculty',
          subtitle: isCommercialOrFit ? 'ADULT PARTICIPANTS (PAYABLE)' : 'FACULTY / CHAPERONES',
          countField: 'female_faculty_count',
          countVal: formData.female_faculty_count,
          roomTypeField: 'female_faculty_room_type',
          roomTypeVal: formData.female_faculty_room_type,
          remainderModeField: 'female_faculty_remainder_mode',
          remainderModeVal: formData.female_faculty_remainder_mode,
          alloc: femaleFacAlloc,
        })}

        {/* Card 4: Male faculty / Adult male */}
        {renderCard({
          title: isCommercialOrFit ? 'Adult male' : 'Male faculty',
          subtitle: isCommercialOrFit ? 'ADULT PARTICIPANTS (PAYABLE)' : 'FACULTY / CHAPERONES',
          countField: 'male_faculty_count',
          countVal: formData.male_faculty_count,
          roomTypeField: 'male_faculty_room_type',
          roomTypeVal: formData.male_faculty_room_type,
          remainderModeField: 'male_faculty_remainder_mode',
          remainderModeVal: formData.male_faculty_remainder_mode,
          alloc: maleFacAlloc,
        })}

        {/* Card 5: Female staff */}
        {renderCard({
          title: 'Female staff',
          subtitle: 'TOUR STAFF',
          countField: 'female_staff_count',
          countVal: formData.female_staff_count,
          roomTypeField: 'female_staff_room_type',
          roomTypeVal: formData.female_staff_room_type,
          remainderModeField: 'female_staff_remainder_mode',
          remainderModeVal: formData.female_staff_remainder_mode,
          alloc: femaleStaffAlloc,
        })}

        {/* Card 6: Male staff */}
        {renderCard({
          title: 'Male staff',
          subtitle: 'TOUR STAFF',
          countField: 'male_staff_count',
          countVal: formData.male_staff_count,
          roomTypeField: 'male_staff_room_type',
          roomTypeVal: formData.male_staff_room_type,
          remainderModeField: 'male_staff_remainder_mode',
          remainderModeVal: formData.male_staff_remainder_mode,
          alloc: maleStaffAlloc,
        })}

        {/* Card 7: FOC / Complimentary Accommodation (Non-Paying Count & Room Type) */}
        <div className="bg-gradient-to-br from-amber-50/70 via-white to-white rounded-2xl border-2 border-dashed border-amber-300 p-5 space-y-4 shadow-2xs hover:border-amber-400 transition-all flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center space-x-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <h4 className="font-bold text-slate-900 text-sm tracking-tight">FOC Count (Non-Paying)</h4>
                </div>
                <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider block mt-0.5">
                  FREE ACCOMMODATION (COMPLIMENTARY)
                </span>
              </div>
              <div className="flex items-center space-x-1.5">
                <input
                  type="number"
                  min="0"
                  placeholder="00.00"
                  value={formData.foc_count === '' ? '' : formData.foc_count}
                  onChange={(e) => {
                    const val = e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value) || 0);
                    setFormData(prev => ({ ...prev, foc_count: val }));
                  }}
                  className="w-16 px-2.5 py-1.5 text-right font-black text-slate-900 border border-amber-200 rounded-xl bg-amber-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400 text-base"
                />
                <span className="text-xs font-semibold text-slate-400 select-none">Pax</span>
              </div>
            </div>

            {/* Room Type Selector for FOC Free Room */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Select Complimentary Room Type
              </span>
              <div className="flex rounded-full border border-slate-200/90 p-0.5 bg-slate-50/50">
                {['Triple', 'Double', 'Single'].map((type) => {
                  const isSelected = (formData.foc_room_type || 'Single') === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, foc_room_type: type }))}
                      className={`flex-1 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#FACC15] text-slate-900 shadow-2xs font-black'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {type}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* FOC Rule & Dynamic Selected Room Benefit */}
            <div className="p-3 bg-white/90 rounded-xl border border-amber-200/80 text-xs space-y-1.5">
              <div className="font-bold text-slate-800 flex items-center justify-between">
                <span>Free FOC Room:</span>
                <span className="text-emerald-800 font-black">
                  {Number(formData.foc_count || 0) === 0 ? '0 Free Rooms' : `1 ${formData.foc_room_type || 'Single'} Room Free`}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {Number(formData.foc_count || 0) > 0 
                  ? `In accommodation, 1 free ${formData.foc_room_type || 'Single'} room will be waived for ${formData.foc_count} complimentary pax.`
                  : 'Enter pax count and select whether a Single, Double, or Triple room is complimentary.'}
              </p>
            </div>
          </div>
        </div>

      </div>

      {/* Detailed Participants & Room Allocation Calculation Summary Table */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 space-y-3 shadow-2xs">
        <div className="border-b border-slate-100 pb-2.5">
          <h4 className="font-bold text-slate-900 text-sm tracking-tight uppercase flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            <span>Participants & Room Allocation Summary Table</span>
          </h4>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase text-[11px]">
                <th className="py-2.5 px-3">Participant Category</th>
                <th className="py-2.5 px-3 text-center">Pax Count</th>
                <th className="py-2.5 px-3">PNC Allocation Formula</th>
                <th className="py-2.5 px-3 text-center">Single</th>
                <th className="py-2.5 px-3 text-center">Double</th>
                <th className="py-2.5 px-3 text-center">Triple</th>
                <th className="py-2.5 px-3 text-right">Total Rooms</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {[
                { title: 'Girls', pax: formData.girls_count, alloc: girlsAlloc },
                { title: 'Boys', pax: formData.boys_count, alloc: boysAlloc },
                { title: isCommercialOrFit ? 'Adult female' : 'Female faculty', pax: formData.female_faculty_count, alloc: femaleFacAlloc },
                { title: isCommercialOrFit ? 'Adult male' : 'Male faculty', pax: formData.male_faculty_count, alloc: maleFacAlloc },
                { title: 'Female staff', pax: formData.female_staff_count, alloc: femaleStaffAlloc },
                { title: 'Male staff', pax: formData.male_staff_count, alloc: maleStaffAlloc },
              ].map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-2.5 px-3 font-bold text-slate-900">{row.title}</td>
                  <td className="py-2.5 px-3 text-center font-bold text-slate-800">{Number(row.pax || 0)} Pax</td>
                  <td className="py-2.5 px-3 text-slate-600 font-medium">{row.alloc.textDescription}</td>
                  <td className="py-2.5 px-3 text-center font-bold text-blue-600">{row.alloc.single}</td>
                  <td className="py-2.5 px-3 text-center font-bold text-amber-600">{row.alloc.double}</td>
                  <td className="py-2.5 px-3 text-center font-bold text-emerald-600">{row.alloc.triple}</td>
                  <td className="py-2.5 px-3 text-right font-black text-slate-900">{row.alloc.totalRooms} Rooms</td>
                </tr>
              ))}
              {Number(formData.foc_count || 0) > 0 && (
                <tr className="bg-amber-50/50 hover:bg-amber-50/80 transition-colors">
                  <td className="py-2.5 px-3 font-bold text-amber-900 flex items-center space-x-1.5">
                    <span className="text-[10px] bg-amber-200 text-amber-900 px-1.5 py-0.5 rounded font-black">FOC</span>
                    <span>Complimentary Room</span>
                  </td>
                  <td className="py-2.5 px-3 text-center font-bold text-amber-800">{Number(formData.foc_count || 0)} Pax</td>
                  <td className="py-2.5 px-3 text-amber-800 font-semibold text-[11px]">
                    1 Free {formData.foc_room_type || 'Single'} Room Waived
                  </td>
                  <td className="py-2.5 px-3 text-center font-bold text-amber-800">
                    {(formData.foc_room_type || 'Single') === 'Single' ? '-1 Free' : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-center font-bold text-amber-800">
                    {formData.foc_room_type === 'Double' ? '-1 Free' : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-center font-bold text-amber-800">
                    {formData.foc_room_type === 'Triple' ? '-1 Free' : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-black text-emerald-700">-1 Room Free</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 font-black text-slate-900 bg-slate-50/80">
                <td className="py-3 px-3 uppercase tracking-wider text-xs">
                  Grand Total Participants & Rooms
                </td>
                <td className="py-3 px-3 text-center text-sm font-bold text-slate-900">
                  {grandTotalPax} Pax
                </td>
                <td className="py-3 px-3 text-slate-400 text-xs font-semibold">
                  Aggregate PNC Requirement
                </td>
                <td className="py-3 px-3 text-center text-sm font-bold text-blue-700">
                  {aggSingle}
                </td>
                <td className="py-3 px-3 text-center text-sm font-bold text-amber-700">
                  {aggDouble}
                </td>
                <td className="py-3 px-3 text-center text-sm font-bold text-emerald-700">
                  {aggTriple}
                </td>
                <td className="py-3 px-3 text-right text-base text-[#92400E]">
                  {aggTotalRooms} Rooms
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Bottom Navigation Buttons */}
      <div className="flex justify-between items-center pt-4 border-t border-slate-100">
        <button
          type="button"
          onClick={onPrev}
          className="flex items-center space-x-2 px-5 py-2.5 rounded-2xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-sm transition-all cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Classification</span>
        </button>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex items-center space-x-2 px-6 py-2.5 rounded-2xl bg-[#FACC15] hover:bg-[#EAB308] text-slate-900 font-bold text-sm shadow-sm transition-all cursor-pointer"
        >
          <span>{isSubmitting ? 'Saving...' : 'Save & Proceed to Accommodation'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

    </form>
  );
}
