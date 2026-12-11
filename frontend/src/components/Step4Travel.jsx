import React, { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, Plus, Trash2, CheckCircle2, AlertCircle, Plane, Bus, Train as TrainIcon, Users, Calculator } from 'lucide-react';
import { getCurrencySymbol } from '../utils/currencies';
import { useAutosave } from '../hooks/useAutosave';
import { getRosterTotalPax } from '../utils/participants';

export default function Step4Travel({ trip, onSave, onNext, onPrev }) {
  const [activeMode, setActiveMode] = useState('Flight'); // 'Flight' | 'Bus' | 'Train'

  const currency = trip?.basic_info?.currency || 'INR';
  const exchangeRate = parseFloat(trip?.basic_info?.exchange_rate) || 1.0;
  const currencySymbol = getCurrencySymbol(currency);

  // Total passengers from Participants tab (single shared function)
  const totalPax = getRosterTotalPax(trip);

  // Single card default creation
  const createDefaultCard = (mode, index = 1) => {
    if (mode === 'Bus') {
      const defaultCapacity = 45;
      const initialBuses = totalPax > 0 ? Math.ceil(totalPax / defaultCapacity) : 1;
      return {
        name: `Bus ${index}`,
        currencyMode: currency || 'INR', // 'INR' or trip currency
        paxPerBus: defaultCapacity,
        totalPaxAllocated: totalPax > 0 ? totalPax : '',
        busCount: initialBuses,
        costPerBus: '',
        busTotalCost: '',
        pricingMode: 'per_bus', // 'per_bus' | 'total'
        rows: []
      };
    }
    return {
      name: `${mode} ${index}`,
      currencyMode: currency || 'INR',
      rows: [
        { type: 'Type 1', fare: '', count: totalPax > 0 ? totalPax : '' }
      ]
    };
  };

  const [travelData, setTravelData] = useState({
    Flight: [createDefaultCard('Flight', 1)],
    Bus: [createDefaultCard('Bus', 1)],
    Train: [createDefaultCard('Train', 1)]
  });

  // Sync state if trip prop updates
  useEffect(() => {
    if (trip?.travel_segments && trip.travel_segments.length > 0) {
      const loaded = { Flight: [], Bus: [], Train: [] };

      trip.travel_segments.forEach(seg => {
        const mode = ['Flight', 'Bus', 'Train'].includes(seg.transport_type)
          ? seg.transport_type
          : 'Flight';

        let rows = [];
        if (seg.fare_details && Array.isArray(seg.fare_details) && seg.fare_details.length > 0) {
          rows = seg.fare_details;
        } else if (seg.notes) {
          try {
            const parsed = JSON.parse(seg.notes);
            if (Array.isArray(parsed) && parsed.length > 0) rows = parsed;
          } catch (e) {}
        }

        if (mode === 'Bus') {
          const firstRow = rows[0] || {};
          const paxPerBus = firstRow.pax_per_bus || 45;
          const totalPaxAllocated = firstRow.total_pax || totalPax;
          const busCount = firstRow.bus_count || firstRow.count || (totalPax > 0 ? Math.ceil(totalPax / paxPerBus) : 1);
          const cardCurrency = firstRow.currency_mode || currency || 'INR';
          
          let costPerBus = '';
          let busTotalCost = '';

          if (firstRow.raw_cost_per_bus !== undefined && firstRow.raw_cost_per_bus !== '' && firstRow.currency_mode === cardCurrency) {
            costPerBus = firstRow.raw_cost_per_bus;
            busTotalCost = (parseFloat(costPerBus) || 0) * busCount;
          } else if (firstRow.fare) {
            // fare in base
            if (cardCurrency === 'INR' && currency !== 'INR') {
              costPerBus = (parseFloat(firstRow.fare) * exchangeRate).toFixed(2);
              if (costPerBus.endsWith('.00')) costPerBus = costPerBus.slice(0, -3);
            } else {
              costPerBus = parseFloat(firstRow.fare) || '';
            }
            busTotalCost = (parseFloat(costPerBus) || 0) * busCount;
          } else if (seg.total_cost) {
            const segTot = parseFloat(seg.total_cost) || 0;
            if (cardCurrency === 'INR' && currency !== 'INR') {
              busTotalCost = (segTot * exchangeRate).toFixed(2);
            } else {
              busTotalCost = segTot;
            }
            costPerBus = busCount > 0 ? (busTotalCost / busCount).toFixed(2) : busTotalCost;
          }

          loaded.Bus.push({
            name: seg.vendor_name || `Bus ${loaded.Bus.length + 1}`,
            currencyMode: cardCurrency,
            paxPerBus: paxPerBus,
            totalPaxAllocated: totalPaxAllocated,
            busCount: busCount,
            costPerBus: costPerBus,
            busTotalCost: busTotalCost,
            pricingMode: firstRow.pricing_mode || 'per_bus',
            rows: rows
          });
        } else {
          // Flight or Train
          if (rows.length === 0) {
            rows = [{ type: 'Type 1', fare: '', count: totalPax > 0 ? totalPax : '' }];
          }
          const cardCurrency = rows[0]?.currency_mode || currency || 'INR';

          const normalizedRows = rows.map(r => {
            let displayedFare = '';
            if (cardCurrency === 'INR' && currency !== 'INR') {
              if (r.raw_fare !== undefined && r.raw_fare !== '' && r.raw_fare !== null && r.currency_mode === 'INR') {
                displayedFare = r.raw_fare;
              } else if (r.fare !== undefined && r.fare !== '' && r.fare !== null) {
                displayedFare = (parseFloat(r.fare) * exchangeRate).toFixed(2);
                if (typeof displayedFare === 'string' && displayedFare.endsWith('.00')) {
                  displayedFare = displayedFare.slice(0, -3);
                }
              }
            } else {
              if (r.raw_fare !== undefined && r.raw_fare !== '' && r.raw_fare !== null && r.currency_mode === currency) {
                displayedFare = r.raw_fare;
              } else if (r.fare !== undefined && r.fare !== '' && r.fare !== null) {
                displayedFare = parseFloat(r.fare) || '';
              }
            }

            return {
              type: r.type || 'Type 1',
              fare: displayedFare,
              count: r.count !== undefined && r.count !== null ? r.count : (totalPax > 0 ? totalPax : ''),
              currency_mode: cardCurrency,
              raw_fare: displayedFare
            };
          });

          loaded[mode].push({
            name: seg.vendor_name || `${mode} ${loaded[mode].length + 1}`,
            currencyMode: cardCurrency,
            rows: normalizedRows
          });
        }
      });

      setTravelData(prev => ({
        Flight: loaded.Flight.length > 0 ? loaded.Flight : prev.Flight,
        Bus: loaded.Bus.length > 0 ? loaded.Bus : prev.Bus,
        Train: loaded.Train.length > 0 ? loaded.Train : prev.Train,
      }));
    } else if (totalPax > 0) {
      setTravelData(prev => {
        const updateIfDefault = (cards, mode) => {
          if (mode === 'Bus') {
            if (cards.length === 1 && !cards[0].costPerBus && !cards[0].busTotalCost) {
              return [createDefaultCard('Bus', 1)];
            }
            return cards;
          }
          if (cards.length === 1 && cards[0].rows?.length === 1 && (!cards[0].rows[0].count || cards[0].rows[0].count === '')) {
            return [{ name: `${mode} 1`, currencyMode: currency || 'INR', rows: [{ type: 'Type 1', fare: '', count: totalPax }] }];
          }
          return cards;
        };
        return {
          Flight: updateIfDefault(prev.Flight, 'Flight'),
          Bus: updateIfDefault(prev.Bus, 'Bus'),
          Train: updateIfDefault(prev.Train, 'Train')
        };
      });
    }
  }, [trip?.id]);

  // Keep single-row Flight/Train counts and Bus pax allocations synced when Participants change
  useEffect(() => {
    if (totalPax <= 0) return;
    setTravelData(prev => ({
      Flight: prev.Flight.map(card => (
        card.rows?.length === 1 && Number(card.rows[0].count) !== totalPax
          ? { ...card, rows: [{ ...card.rows[0], count: totalPax }] }
          : card
      )),
      Train: prev.Train.map(card => (
        card.rows?.length === 1 && Number(card.rows[0].count) !== totalPax
          ? { ...card, rows: [{ ...card.rows[0], count: totalPax }] }
          : card
      )),
      Bus: prev.Bus.map(card => {
        const cap = parseInt(card.paxPerBus) || 45;
        const nextBuses = Math.ceil(totalPax / cap);
        if (Number(card.totalPaxAllocated) === totalPax && Number(card.busCount) === nextBuses) {
          return card;
        }
        const rawCostPerBus = parseFloat(card.costPerBus) || 0;
        const nextTotal = card.pricingMode === 'total' ? (parseFloat(card.busTotalCost) || 0) : (rawCostPerBus * nextBuses);
        return {
          ...card,
          totalPaxAllocated: totalPax,
          busCount: nextBuses,
          busTotalCost: card.pricingMode === 'total' ? card.busTotalCost : (rawCostPerBus > 0 ? nextTotal : ''),
        };
      }),
    }));
  }, [totalPax]);

  // Card Management
  const addCard = (mode) => {
    setTravelData(prev => {
      const currentList = prev[mode] || [];
      const nextIdx = currentList.length + 1;
      return {
        ...prev,
        [mode]: [
          ...currentList,
          createDefaultCard(mode, nextIdx)
        ]
      };
    });
  };

  const removeCard = (mode, index) => {
    setTravelData(prev => ({
      ...prev,
      [mode]: (prev[mode] || []).filter((_, i) => i !== index)
    }));
  };

  const updateCardName = (mode, index, name) => {
    setTravelData(prev => {
      const modeCards = [...(prev[mode] || [])];
      if (!modeCards[index]) return prev;
      modeCards[index] = { ...modeCards[index], name };
      return { ...prev, [mode]: modeCards };
    });
  };

  const updateCardCurrency = (mode, cardIdx, newCurrency) => {
    setTravelData(prev => {
      const modeCards = [...(prev[mode] || [])];
      if (!modeCards[cardIdx]) return prev;
      const oldCurrency = modeCards[cardIdx].currencyMode || currency;
      if (oldCurrency === newCurrency) return prev;

      const card = { ...modeCards[cardIdx], currencyMode: newCurrency };

      if (mode === 'Bus') {
        // Convert entered cost if switching
        if (card.costPerBus !== '') {
          const num = parseFloat(card.costPerBus) || 0;
          if (newCurrency === 'INR') {
            card.costPerBus = (num * exchangeRate).toFixed(2);
          } else {
            card.costPerBus = (num / exchangeRate).toFixed(4);
          }
        }
        if (card.busTotalCost !== '') {
          const numTot = parseFloat(card.busTotalCost) || 0;
          if (newCurrency === 'INR') {
            card.busTotalCost = (numTot * exchangeRate).toFixed(2);
          } else {
            card.busTotalCost = (numTot / exchangeRate).toFixed(2);
          }
        }
      } else {
        // Convert rows
        card.rows = (card.rows || []).map(r => {
          if (!r.fare || r.fare === '') return { ...r, currency_mode: newCurrency };
          const num = parseFloat(r.fare) || 0;
          let convertedFare = r.fare;
          if (newCurrency === 'INR') {
            convertedFare = (num * exchangeRate).toFixed(2);
            if (convertedFare.endsWith('.00')) convertedFare = convertedFare.slice(0, -3);
          } else {
            convertedFare = (num / exchangeRate).toFixed(2);
          }
          return { ...r, fare: convertedFare, raw_fare: convertedFare, currency_mode: newCurrency };
        });
      }

      modeCards[cardIdx] = card;
      return { ...prev, [mode]: modeCards };
    });
  };

  // Bus specific field updates
  const updateBusField = (cardIdx, field, val) => {
    setTravelData(prev => {
      const modeCards = [...(prev.Bus || [])];
      if (!modeCards[cardIdx]) return prev;

      const card = { ...modeCards[cardIdx] };
      card[field] = val;

      if (field === 'paxPerBus' || field === 'totalPaxAllocated') {
        const capacity = parseInt(field === 'paxPerBus' ? val : card.paxPerBus) || 45;
        const paxCount = parseInt(field === 'totalPaxAllocated' ? val : card.totalPaxAllocated) || totalPax || 0;
        if (capacity > 0 && paxCount > 0) {
          card.busCount = Math.ceil(paxCount / capacity);
        }
        // Recompute total amount
        const cPerBus = parseFloat(card.costPerBus) || 0;
        card.busTotalCost = (card.busCount * cPerBus).toFixed(2);
      } else if (field === 'busCount') {
        const bCount = parseInt(val) || 0;
        const cPerBus = parseFloat(card.costPerBus) || 0;
        card.busTotalCost = (bCount * cPerBus).toFixed(2);
      } else if (field === 'costPerBus') {
        const cPerBus = parseFloat(val) || 0;
        const bCount = parseInt(card.busCount) || 1;
        card.busTotalCost = (bCount * cPerBus).toFixed(2);
      } else if (field === 'busTotalCost') {
        const tot = parseFloat(val) || 0;
        const bCount = parseInt(card.busCount) || 1;
        card.costPerBus = bCount > 0 ? (tot / bCount).toFixed(2) : tot;
      }

      modeCards[cardIdx] = card;
      return { ...prev, Bus: modeCards };
    });
  };

  // Flight/Train Row Management
  const addTypeRow = (mode, cardIdx) => {
    setTravelData(prev => {
      const modeCards = [...(prev[mode] || [])];
      if (!modeCards[cardIdx]) return prev;

      const card = { ...modeCards[cardIdx] };
      const rows = [...(card.rows || [])];
      const nextTypeNum = rows.length + 1;

      rows.push({ type: `Type ${nextTypeNum}`, fare: '', count: '' });
      card.rows = rows;
      modeCards[cardIdx] = card;

      return {
        ...prev,
        [mode]: modeCards
      };
    });
  };

  const removeTypeRow = (mode, cardIdx, rowIdx) => {
    setTravelData(prev => {
      const modeCards = [...(prev[mode] || [])];
      if (!modeCards[cardIdx]) return prev;

      const card = { ...modeCards[cardIdx] };
      let rows = (card.rows || []).filter((_, i) => i !== rowIdx);

      if (rows.length === 0) {
        rows = [{ type: 'Type 1', fare: '', count: totalPax > 0 ? totalPax : '' }];
      } else if (totalPax > 0 && rows.length > 0) {
        const otherCounts = rows.slice(1).reduce((sum, r) => sum + (parseInt(r.count) || 0), 0);
        rows[0] = { ...rows[0], count: Math.max(0, totalPax - otherCounts) };
      }

      card.rows = rows;
      modeCards[cardIdx] = card;

      return {
        ...prev,
        [mode]: modeCards
      };
    });
  };

  const updateCardRow = (mode, cardIdx, rowIdx, field, val) => {
    setTravelData(prev => {
      const modeCards = [...(prev[mode] || [])];
      if (!modeCards[cardIdx]) return prev;

      const card = { ...modeCards[cardIdx] };
      const rows = (card.rows || []).map(r => ({ ...r }));
      if (!rows[rowIdx]) return prev;

      rows[rowIdx][field] = val;
      if (field === 'fare') {
        rows[rowIdx].raw_fare = val;
        rows[rowIdx].currency_mode = card.currencyMode || currency || 'INR';
      }

      if (field === 'count' && totalPax > 0) {
        if (rowIdx > 0) {
          const sumOtherCounts = rows.slice(1).reduce((sum, r) => sum + (parseInt(r.count) || 0), 0);
          const remainingForType1 = Math.max(0, totalPax - sumOtherCounts);
          rows[0].count = remainingForType1;
        }
      }

      card.rows = rows;
      modeCards[cardIdx] = card;

      return {
        ...prev,
        [mode]: modeCards
      };
    });
  };

  // Helper: Card Subtotal in Base Currency (Trip Currency)
  const getCardSubtotalInBase = (mode, card) => {
    const isCardInr = card.currencyMode === 'INR' && currency !== 'INR';

    if (mode === 'Bus') {
      const bCount = parseInt(card.busCount) || 1;
      const cPerBus = parseFloat(card.costPerBus) || 0;
      const cardTotal = bCount * cPerBus;
      return isCardInr ? cardTotal / exchangeRate : cardTotal;
    }

    return (card.rows || []).reduce((sum, r) => {
      const f = parseFloat(r.fare) || 0;
      const c = parseInt(r.count) || 0;
      const rawSub = f * c;
      return sum + (isCardInr ? rawSub / exchangeRate : rawSub);
    }, 0);
  };

  // Grand total calculation across all travel modes (Normalized to Trip Base Currency)
  const grandTotalInBase = Object.entries(travelData).reduce((total, [mode, cards]) => {
    return total + cards.reduce((cTotal, card) => cTotal + getCardSubtotalInBase(mode, card), 0);
  }, 0);

  // Consolidated summary rows for the calculation breakdown table
  const allSummaryItems = [];
  ['Flight', 'Bus', 'Train'].forEach(mode => {
    (travelData[mode] || []).forEach((card, cIdx) => {
      const isCardInr = card.currencyMode === 'INR' && currency !== 'INR';
      const cSymbol = card.currencyMode === 'INR' ? '₹' : currencySymbol;

      if (mode === 'Bus') {
        const bCount = parseInt(card.busCount) || 1;
        const paxCap = parseInt(card.paxPerBus) || 45;
        const paxAlloc = parseInt(card.totalPaxAllocated) || totalPax || 1;
        const rawCostPerBus = parseFloat(card.costPerBus) || 0;
        const rawTotal = bCount * rawCostPerBus;
        const rawCostPerPax = paxAlloc > 0 ? rawTotal / paxAlloc : 0;

        const baseSubtotal = isCardInr ? rawTotal / exchangeRate : rawTotal;
        const baseFarePerHead = isCardInr ? rawCostPerPax / exchangeRate : rawCostPerPax;

        if (rawCostPerBus > 0 || card.busTotalCost > 0 || (travelData.Bus || []).length === 1) {
          allSummaryItems.push({
            mode: 'Bus',
            cardName: card.name || `Bus ${cIdx + 1}`,
            type: `${bCount} Buses (${paxCap} seats/bus)`,
            farePerHeadBase: baseFarePerHead,
            displayFarePerHead: rawCostPerPax,
            currencySymbol: cSymbol,
            count: paxAlloc,
            subtotalBase: baseSubtotal,
            displaySubtotal: rawTotal,
            isCardInr
          });
        }
      } else {
        (card.rows || []).forEach((row, rIdx) => {
          const rawFare = parseFloat(row.fare) || 0;
          const count = parseInt(row.count) || 0;
          const rawSubtotal = rawFare * count;

          const baseFare = isCardInr ? rawFare / exchangeRate : rawFare;
          const baseSubtotal = isCardInr ? rawSubtotal / exchangeRate : rawSubtotal;

          if (rawFare > 0 || count > 0 || card.rows.length === 1) {
            allSummaryItems.push({
              mode,
              cardName: card.name || `${mode} ${cIdx + 1}`,
              type: row.type || `Type ${rIdx + 1}`,
              farePerHeadBase: baseFare,
              displayFarePerHead: rawFare,
              currencySymbol: cSymbol,
              count,
              subtotalBase: baseSubtotal,
              displaySubtotal: rawSubtotal,
              isCardInr
            });
          }
        });
      }
    });
  });

  const totalSummaryPax = allSummaryItems.reduce((sum, item) => sum + (item.count || 0), 0);

  const segmentsToSave = useMemo(() => {
    const list = [];
    ['Flight', 'Bus', 'Train'].forEach(mode => {
      (travelData[mode] || []).forEach((card, idx) => {
        const isCardInr = card.currencyMode === 'INR' && currency !== 'INR';

        if (mode === 'Bus') {
          const bCount = parseInt(card.busCount) || 1;
          const paxCap = parseInt(card.paxPerBus) || 45;
          const paxAlloc = parseInt(card.totalPaxAllocated) || totalPax || 0;
          const rawCostPerBus = parseFloat(card.costPerBus) || 0;
          const rawTotal = bCount * rawCostPerBus;
          const costPerBusInBase = isCardInr ? rawCostPerBus / exchangeRate : rawCostPerBus;
          const totalAmountInBase = isCardInr ? rawTotal / exchangeRate : rawTotal;
          const costPerPaxInBase = paxAlloc > 0 ? totalAmountInBase / paxAlloc : 0;

          const busRow = {
            type: `${bCount} Buses (${paxCap} seats/bus)`,
            fare: costPerBusInBase,
            count: bCount,
            pax_per_bus: paxCap,
            total_pax: paxAlloc,
            cost_per_pax: costPerPaxInBase,
            bus_count: bCount,
            currency_mode: card.currencyMode || 'INR',
            raw_cost_per_bus: rawCostPerBus,
            raw_total_cost: rawTotal
          };

          list.push({
            transport_type: 'Bus',
            vendor_name: card.name || `Bus ${idx + 1}`,
            total_cost: totalAmountInBase,
            notes: JSON.stringify([busRow]),
            fare_details: [busRow]
          });
        } else {
          const cleanRows = (card.rows || []).map(r => {
            const rawFare = parseFloat(r.fare) || 0;
            const count = parseInt(r.count) || 0;
            const fareInBase = isCardInr ? rawFare / exchangeRate : rawFare;
            return {
              type: r.type || 'Standard',
              fare: fareInBase,
              count: count,
              raw_fare: rawFare,
              currency_mode: card.currencyMode || 'INR'
            };
          });

          const cardTotalBase = cleanRows.reduce((sum, r) => sum + r.fare * r.count, 0);

          list.push({
            transport_type: mode,
            vendor_name: card.name || `${mode} ${idx + 1}`,
            total_cost: cardTotalBase,
            notes: JSON.stringify(cleanRows),
            fare_details: cleanRows
          });
        }
      });
    });
    return list;
  }, [travelData, currency, exchangeRate, totalPax]);

  useAutosave(onSave, segmentsToSave);

  const currentCards = travelData[activeMode] || [];

  return (
    <form onSubmit={(e) => e.preventDefault()} className="bg-white rounded-3xl border border-[#EEE9DF] p-5 md:p-6 shadow-xs space-y-4">
      
      {/* Header Pill & Top Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-amber-800 uppercase tracking-wider">
            STEP 4 : TRAVEL &amp; LOGISTICS
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onPrev}
            className="px-5 py-2 rounded-xl bg-[#FEF9EE] hover:bg-[#FDF3DE] text-slate-700 font-bold text-xs border border-[#F2E8D5] transition-all cursor-pointer"
          >
            Back
          </button>
        </div>
      </div>

      {/* Mode Switcher Tabs (Flight, Bus, Train) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-1">
        <div className="bg-[#F1F5F9] p-1 rounded-2xl flex space-x-1 overflow-x-auto no-scrollbar max-w-full">
          {[
            { id: 'Flight', icon: Plane, label: 'Flights' },
            { id: 'Bus', icon: Bus, label: 'Bus & Coach' },
            { id: 'Train', icon: TrainIcon, label: 'Train & Rail' },
          ].map((item) => {
            const Icon = item.icon;
            const isSelected = activeMode === item.id;
            const count = (travelData[item.id] || []).length;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveMode(item.id)}
                className={`flex items-center space-x-1.5 sm:space-x-2 px-3.5 sm:px-5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-[#FACC15] text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
                <span className={`px-1.5 py-0.2 rounded-md text-[10px] ${isSelected ? 'bg-amber-400 text-amber-950' : 'bg-slate-200 text-slate-600'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="text-left md:text-right">
          <span className="text-[11px] text-slate-400 font-medium">
            Trip Base Currency: <strong className="text-slate-700">{currency} ({currencySymbol})</strong>
            {currency !== 'INR' && ` · 1 ${currency} = ₹${exchangeRate}`}
          </span>
        </div>
      </div>

      {/* Cards for Active Mode */}
      <div className="space-y-5 mb-7">
        {currentCards.length === 0 ? (
          <div className="relative text-center py-8 px-4 border border-dashed border-slate-200 rounded-2xl bg-white/60 text-slate-500 text-xs font-medium flex flex-col items-center justify-center space-y-3">
            <span>No {activeMode} cards configured yet.</span>
            <button
              type="button"
              onClick={() => addCard(activeMode)}
              className="flex items-center space-x-2 px-5 py-2.5 rounded-2xl bg-[#FEF08A] hover:bg-[#FACC15] text-[#854D0E] font-bold text-xs shadow-2xs border border-[#FDE68A] transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#854D0E]" />
              <span>Add {activeMode}</span>
            </button>
          </div>
        ) : (
          currentCards.map((card, cardIdx) => {
            const cardCurrency = card.currencyMode || currency || 'INR';
            const isCardInr = cardCurrency === 'INR' && currency !== 'INR';
            const activeCardSymbol = cardCurrency === 'INR' ? '₹' : currencySymbol;

            {/* BUS MODE CARD */}
            if (activeMode === 'Bus') {
              const bCount = parseInt(card.busCount) || 1;
              const paxCap = parseInt(card.paxPerBus) || 45;
              const paxAlloc = parseInt(card.totalPaxAllocated) || totalPax || 0;
              const cPerBus = parseFloat(card.costPerBus) || 0;
              const totalAmount = bCount * cPerBus;
              const costPerPax = paxAlloc > 0 ? totalAmount / paxAlloc : 0;
              const totalSeats = bCount * paxCap;
              const vacantSeats = totalSeats - paxAlloc;

              return (
                <div key={cardIdx} className="bg-white rounded-3xl border border-slate-200/90 p-6 space-y-5 shadow-2xs relative">
                  
                  {/* Top Bar: Name, Currency Selector & Delete */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                      <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-sm">
                        <Bus className="w-4 h-4" />
                      </div>
                      <input
                        type="text"
                        value={card.name !== undefined ? card.name : ''}
                        onChange={(e) => updateCardName('Bus', cardIdx, e.target.value)}
                        placeholder={`Bus ${cardIdx + 1}`}
                        className="font-bold text-slate-900 text-sm bg-transparent border-b border-slate-300 hover:border-slate-400 focus:border-amber-500 focus:outline-none pb-0.5 w-44 sm:w-56 transition-colors cursor-text"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                      {/* Per-card Currency Selector */}
                      {currency !== 'INR' && (
                        <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs">
                          <button
                            type="button"
                            onClick={() => updateCardCurrency('Bus', cardIdx, currency)}
                            className={`px-3 py-1 rounded-lg font-bold transition-all text-xs cursor-pointer ${
                              cardCurrency === currency
                                ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            {currency} ({currencySymbol})
                          </button>
                          <button
                            type="button"
                            onClick={() => updateCardCurrency('Bus', cardIdx, 'INR')}
                            className={`px-3 py-1 rounded-lg font-bold transition-all text-xs cursor-pointer ${
                              cardCurrency === 'INR'
                                ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            INR (₹)
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => removeCard('Bus', cardIdx)}
                        className="text-slate-400 hover:text-red-500 transition-colors p-1 cursor-pointer"
                        title={`Delete ${card.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Bus Operational & Capacity Parameters Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-slate-50/70 p-4 rounded-2xl border border-slate-100">
                    
                    {/* 1. Pax to Cater */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        Passengers to Cater
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min="1"
                          value={card.totalPaxAllocated !== undefined && card.totalPaxAllocated !== null ? card.totalPaxAllocated : ''}
                          onChange={(e) => updateBusField(cardIdx, 'totalPaxAllocated', e.target.value)}
                          placeholder="00.00"
                          className="w-full pl-3 pr-12 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                        />
                        <span className="absolute right-3 top-2.5 text-xs font-semibold text-slate-400 select-none">
                          Pax
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 block">Total group to transport</span>
                    </div>

                    {/* 2. Pax per Bus (Capacity) */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        Pax Per Bus (Capacity)
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min="1"
                          value={card.paxPerBus !== undefined && card.paxPerBus !== null ? card.paxPerBus : ''}
                          onChange={(e) => updateBusField(cardIdx, 'paxPerBus', e.target.value)}
                          placeholder="00.00"
                          className="w-full pl-3 pr-14 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                        />
                        <span className="absolute right-3 top-2.5 text-xs font-semibold text-slate-400 select-none">
                          Seats
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 block">Standard bus seat count</span>
                    </div>

                    {/* 3. Total Count of Buses */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        Total Count of Buses
                      </label>
                      <div className="flex items-center space-x-1.5">
                        <button
                          type="button"
                          onClick={() => updateBusField(cardIdx, 'busCount', Math.max(1, bCount - 1))}
                          className="w-8 h-9 rounded-xl bg-white border border-slate-200 font-bold text-slate-700 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min="1"
                          placeholder="00.00"
                          value={card.busCount !== undefined && card.busCount !== null ? card.busCount : ''}
                          onChange={(e) => updateBusField(cardIdx, 'busCount', e.target.value)}
                          className="flex-1 text-center py-2 rounded-xl border border-slate-200 text-sm font-black text-slate-900 bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                        />
                        <button
                          type="button"
                          onClick={() => updateBusField(cardIdx, 'busCount', bCount + 1)}
                          className="w-8 h-9 rounded-xl bg-white border border-slate-200 font-bold text-slate-700 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                      <span className="text-[10px] text-emerald-700 font-bold block">
                        {paxAlloc > 0 && paxCap > 0 ? `Required: ${Math.ceil(paxAlloc / paxCap)} buses` : ''}
                      </span>
                    </div>

                    {/* 4. Cost of Bus (Per Vehicle) */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        Cost of Bus (Per Bus)
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-2 text-xs font-bold text-slate-500 select-none">
                          {activeCardSymbol}
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={card.costPerBus !== undefined ? card.costPerBus : ''}
                          onChange={(e) => updateBusField(cardIdx, 'costPerBus', e.target.value)}
                          placeholder="00.00"
                          className="w-full pl-7 pr-3 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-900 bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                        />
                      </div>
                      <span className="text-[10px] text-slate-400 block">Hire rate per coach</span>
                    </div>

                  </div>

                  {/* Bus Calculation & Estimation KPI Output Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    
                    {/* Capacity Summary Badge */}
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                      <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                        Fleet Capacity
                      </span>
                      <div className="text-base font-extrabold text-slate-800">
                        {bCount} {bCount === 1 ? 'Bus' : 'Buses'} · {totalSeats} Total Seats
                      </div>
                      <div className="text-xs text-slate-500">
                        {vacantSeats >= 0 ? (
                          <span className="text-emerald-700 font-semibold">{vacantSeats} vacant buffer seats</span>
                        ) : (
                          <span className="text-rose-600 font-bold">{Math.abs(vacantSeats)} seats shortage</span>
                        )}
                      </div>
                    </div>

                    {/* Cost of Pax (Cost per person) */}
                    <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/90 space-y-1">
                      <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wider block">
                        Cost of Pax (Per Person)
                      </span>
                      <div className="text-xl font-black text-amber-950 tracking-tight">
                        {activeCardSymbol}{costPerPax.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                      <div className="text-[11px] text-amber-800 font-medium">
                        {currency !== 'INR' && (
                          <span>
                            {isCardInr
                              ? `≈ ${currencySymbol} ${(costPerPax / exchangeRate).toFixed(2)} / pax`
                              : `≈ ₹ ${(costPerPax * exchangeRate).toFixed(2)} / pax`}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Total Bus Amount */}
                    <div className="p-3.5 rounded-2xl bg-[#10264B] text-white space-y-1">
                      <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
                        Total Amount ({bCount} {bCount === 1 ? 'Bus' : 'Buses'})
                      </span>
                      <div
                        className="text-2xl font-black text-[#FACC15] tracking-tight cursor-help"
                        title={`${(parseFloat(card.costPerBus) || 0).toLocaleString()} × ${bCount} = ${activeCardSymbol}${totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                      >
                        {activeCardSymbol}{totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                      <div className="text-[11px] text-slate-300 font-medium">
                        {currency !== 'INR' && (
                          <span>
                            {isCardInr
                              ? `≈ ${currencySymbol} ${(totalAmount / exchangeRate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                              : `≈ ₹ ${(totalAmount * exchangeRate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                          </span>
                        )}
                      </div>
                    </div>

                  </div>

                </div>
              );
            }

            {/* FLIGHT & TRAIN MODE CARD */}
            const cardTotalPax = (card.rows || []).reduce((sum, r) => sum + (parseInt(r.count) || 0), 0);
            const isBalanced = totalPax > 0 && cardTotalPax === totalPax;
            const isOver = totalPax > 0 && cardTotalPax > totalPax;

            return (
              <div key={cardIdx} className="bg-white rounded-3xl border border-slate-200/90 p-6 space-y-4 shadow-2xs relative">
                
                {/* Card Top Row: Name, Currency Selector & Delete */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-800 flex items-center justify-center font-bold text-sm">
                      {activeMode === 'Flight' ? <Plane className="w-4 h-4" /> : <TrainIcon className="w-4 h-4" />}
                    </div>
                    <input
                      type="text"
                      value={card.name !== undefined ? card.name : ''}
                      onChange={(e) => updateCardName(activeMode, cardIdx, e.target.value)}
                      placeholder={`${activeMode} ${cardIdx + 1}`}
                      className="font-bold text-slate-900 text-sm bg-transparent border-b border-slate-300 hover:border-slate-400 focus:border-amber-500 focus:outline-none pb-0.5 w-40 sm:w-52 transition-colors cursor-text"
                    />

                    {/* Passenger Tally Badge */}
                    {totalPax > 0 && (
                      <span className={`inline-flex items-center space-x-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        isBalanced 
                          ? 'bg-emerald-100 text-emerald-800' 
                          : isOver 
                          ? 'bg-rose-100 text-rose-800' 
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {isBalanced ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>Tally: {cardTotalPax} / {totalPax} Pax</span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="w-3 h-3" />
                            <span>Tally: {cardTotalPax} / {totalPax} Pax ({totalPax - cardTotalPax > 0 ? `${totalPax - cardTotalPax} unallocated` : `${cardTotalPax - totalPax} over`})</span>
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    {/* Per-card Currency Selector */}
                    {currency !== 'INR' && (
                      <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs">
                        <button
                          type="button"
                          onClick={() => updateCardCurrency(activeMode, cardIdx, currency)}
                          className={`px-3 py-1 rounded-lg font-bold transition-all text-xs cursor-pointer ${
                            cardCurrency === currency
                              ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          {currency} ({currencySymbol})
                        </button>
                        <button
                          type="button"
                          onClick={() => updateCardCurrency(activeMode, cardIdx, 'INR')}
                          className={`px-3 py-1 rounded-lg font-bold transition-all text-xs cursor-pointer ${
                            cardCurrency === 'INR'
                              ? 'bg-[#FACC15] text-[#854D0E] shadow-2xs'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          INR (₹)
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => removeCard(activeMode, cardIdx)}
                      className="text-slate-400 hover:text-red-500 transition-colors p-1 cursor-pointer"
                      title={`Delete ${card.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Table Column Headers */}
                <div className="hidden sm:grid sm:grid-cols-12 text-xs font-semibold text-slate-400 px-2 pb-1 gap-3">
                  <div className="col-span-3">Fare Category / Type</div>
                  <div className="col-span-4">Fare per head ({activeCardSymbol})</div>
                  <div className="col-span-3">Passenger Count</div>
                  <div className="col-span-2 text-right">Total</div>
                </div>

                {/* Table Rows */}
                <div className="space-y-3">
                  {(card.rows || []).map((row, rIdx) => {
                    const rawFare = parseFloat(row.fare) || 0;
                    const countNum = parseInt(row.count) || 0;
                    const rowTotal = rawFare * countNum;

                    return (
                      <div key={rIdx} className="grid grid-cols-1 sm:grid-cols-12 items-start sm:items-center gap-3 p-3 sm:p-0 sm:px-2 bg-slate-50/70 sm:bg-transparent rounded-2xl sm:rounded-none border border-slate-100 sm:border-0">
                        
                        {/* Type Label / Input */}
                        <div className="sm:col-span-3 text-sm font-semibold text-slate-800 flex items-center justify-between sm:pr-2">
                          <div className="w-full">
                            <span className="sm:hidden block text-[10px] font-bold text-slate-400 uppercase mb-1">Fare Category / Type</span>
                            <div className="flex items-center">
                              <input
                                type="text"
                                value={row.type !== undefined ? row.type : ''}
                                onChange={(e) => updateCardRow(activeMode, cardIdx, rIdx, 'type', e.target.value)}
                                placeholder={`Type ${rIdx + 1}`}
                                className="font-semibold text-slate-800 text-sm bg-transparent border-b border-slate-300 hover:border-slate-400 focus:border-amber-500 focus:outline-none pb-0.5 w-full mr-2 transition-colors cursor-text"
                              />
                              {card.rows.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeTypeRow(activeMode, cardIdx, rIdx)}
                                  className="text-slate-300 hover:text-red-500 text-xs transition-colors p-1 shrink-0"
                                  title="Remove this type"
                                >
                                  ✕
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Fare per head in Card's Currency */}
                        <div className="sm:col-span-4">
                          <span className="sm:hidden block text-[10px] font-bold text-slate-400 uppercase mb-1">Fare per head ({activeCardSymbol})</span>
                          <div className="relative">
                            <span className="absolute left-3 top-2.5 text-slate-400 font-bold text-xs select-none">
                              {activeCardSymbol}
                            </span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="00.00"
                              value={row.fare !== undefined && row.fare !== null ? row.fare : ''}
                              onChange={(e) => updateCardRow(activeMode, cardIdx, rIdx, 'fare', e.target.value)}
                              className="w-full pl-7 pr-3 py-2 rounded-2xl border border-slate-200 text-sm font-bold text-slate-800 bg-white placeholder:text-slate-300 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                            />
                          </div>
                          {currency !== 'INR' && rawFare > 0 && (
                            <div className="text-[10px] text-slate-400 font-medium pl-1 mt-0.5">
                              {isCardInr
                                ? `≈ ${currencySymbol} ${(rawFare / exchangeRate).toFixed(2)}`
                                : `≈ ₹ ${(rawFare * exchangeRate).toFixed(2)}`}
                            </div>
                          )}
                        </div>

                        {/* Passenger Count */}
                        <div className="sm:col-span-3">
                          <span className="sm:hidden block text-[10px] font-bold text-slate-400 uppercase mb-1">Passenger Count</span>
                          <div className="relative">
                            <input
                              type="number"
                              min="0"
                              placeholder="00.00"
                              value={row.count !== undefined && row.count !== null && row.count !== '' ? row.count : ''}
                              onChange={(e) => updateCardRow(activeMode, cardIdx, rIdx, 'count', e.target.value)}
                              className={`w-full pl-3 pr-14 py-2 rounded-2xl border text-sm font-bold bg-white focus:outline-none focus:ring-2 focus:ring-[#FACC15] ${
                                rIdx === 0 && card.rows.length > 1
                                  ? 'border-amber-300 text-amber-900 bg-amber-50/30'
                                  : 'border-slate-200 text-slate-800'
                              }`}
                            />
                            <span className="absolute right-3 top-2.5 text-slate-400 text-xs font-semibold select-none">
                              Count
                            </span>
                          </div>
                        </div>

                        {/* Row Subtotal */}
                        <div className="sm:col-span-2 text-left sm:text-right flex sm:block items-center justify-between pt-1 sm:pt-0">
                          <span className="sm:hidden text-[10px] font-bold text-slate-400 uppercase">Total</span>
                          <div
                            className="font-black text-slate-900 text-base cursor-help"
                            title={`${rawFare.toLocaleString()} × ${countNum} = ${activeCardSymbol}${rowTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                          >
                            {activeCardSymbol}{rowTotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                          </div>
                          {currency !== 'INR' && rowTotal > 0 && (
                            <div className="text-[10px] text-slate-400 font-normal">
                              {isCardInr
                                ? `≈ ${currencySymbol} ${(rowTotal / exchangeRate).toFixed(2)}`
                                : `≈ ₹ ${(rowTotal * exchangeRate).toFixed(2)}`}
                            </div>
                          )}
                        </div>

                      </div>
                    );
                  })}
                </div>

                {/* Option to Add Another Type in this Card */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => addTypeRow(activeMode, cardIdx)}
                    className="inline-flex items-center space-x-1.5 text-amber-800 hover:text-amber-900 font-bold bg-[#FEF9C3] hover:bg-[#FEF08A] px-3 py-1.5 rounded-xl border border-amber-200 transition-all cursor-pointer shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Type to {card.name}</span>
                  </button>
                </div>

              </div>
            );
          })
        )}
      </div>

      {/* Floating Add Card Button */}
      {currentCards.length > 0 && (
        <div className="flex justify-center -mt-2 mb-6">
          <button
            type="button"
            onClick={() => addCard(activeMode)}
            className="flex items-center space-x-2 px-5 py-2 rounded-2xl bg-white hover:bg-amber-50 border-2 border-[#EAB308] text-[#854D0E] font-bold text-xs shadow-xs transition-all hover:scale-105 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#854D0E]" />
            <span>Add Another {activeMode}</span>
          </button>
        </div>
      )}

      {/* Consolidated Travel Cost Breakdown Table */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 space-y-3 shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <h4 className="font-bold text-slate-900 text-sm tracking-tight uppercase flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            <span>Travel Cost Calculation Summary Table</span>
          </h4>
        </div>

        {allSummaryItems.length === 0 ? (
          <div className="text-center py-3 text-slate-400 text-xs font-medium">
            No travel fares configured yet. Enter fare rates above to generate the cost calculation breakdown.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase text-[11px]">
                  <th className="py-2.5 px-3">Mode</th>
                  <th className="py-2.5 px-3">Segment Name</th>
                  <th className="py-2.5 px-3">Details / Capacity</th>
                  <th className="py-2.5 px-3 text-right">Cost Per Pax</th>
                  <th className="py-2.5 px-3 text-center">Pax / Units</th>
                  <th className="py-2.5 px-3 text-right">Subtotal (Entered)</th>
                  <th className="py-2.5 px-3 text-right">Subtotal ({currencySymbol})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {allSummaryItems.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full font-bold text-[10px] ${
                        item.mode === 'Flight' 
                          ? 'bg-blue-100 text-blue-800' 
                          : item.mode === 'Bus' 
                          ? 'bg-amber-100 text-amber-800' 
                          : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {item.mode}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-900">
                      {item.cardName}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-700">
                      {item.type}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-800">
                      {item.currencySymbol}{item.displayFarePerHead.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-slate-800">
                      {item.count} Pax
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-700">
                      {item.currencySymbol}{item.displaySubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td
                      className="py-2.5 px-3 text-right font-black text-slate-900 cursor-help"
                      title={`${item.displayFarePerHead.toLocaleString(undefined, { maximumFractionDigits: 2 })} × ${item.count} = ${currencySymbol}${item.subtotalBase.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    >
                      {currencySymbol}{item.subtotalBase.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 font-black text-slate-900 bg-slate-50/80">
                  <td colSpan="4" className="py-3 px-3 uppercase tracking-wider text-xs">
                    Grand Total Travel Cost
                  </td>
                  <td className="py-3 px-3 text-center text-sm font-bold text-slate-800">
                    {totalPax} Pax
                  </td>
                  <td className="py-3 px-3 text-right text-xs text-slate-500">
                    {currency !== 'INR' && `₹ ${(grandTotalInBase * exchangeRate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                  </td>
                  <td
                    className="py-3 px-3 text-right text-base text-[#92400E] cursor-help"
                    title={`${allSummaryItems.map(i => i.subtotalBase.toLocaleString(undefined, { maximumFractionDigits: 2 })).join(' + ')} = ${currencySymbol}${grandTotalInBase.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                  >
                    {currencySymbol}{grandTotalInBase.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Bottom Navigation Buttons */}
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
        </div>
      </div>

    </form>
  );
}
