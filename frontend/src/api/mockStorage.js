// Mock Storage Engine for standalone frontend testing (e.g., Vercel deployment)
// Allows creating trips, editing all 11 steps, running real-time room & financial calculations,
// and persisting changes to localStorage without requiring an external backend.

const STORAGE_KEY = 'vexplore_mock_trips_v1';

export const INITIAL_CATEGORIES = [
  { id: 1, name: 'Domestic', description: 'Domestic tours within India' },
  { id: 2, name: 'International', description: 'International tours outside India' }
];

export const INITIAL_TYPES = [
  { id: 1, name: 'Educational', description: 'School/College Student Immersion' },
  { id: 2, name: 'Corporate', description: 'Corporate & Company Trips' },
  { id: 3, name: 'Leisure', description: 'FIT & Leisure Tours' }
];

export const INITIAL_PLANNING_MODES = [
  { id: 1, name: 'Comprehensive (11 Steps)' },
  { id: 2, name: 'DMC Quick Quote' },
  { id: 3, name: 'Estimation Only' }
];

// PNC Room Allocation Logic matching backend room_allocation.py
function allocateGroupRooms(count, mode = 'Triple') {
  const n = parseInt(count) || 0;
  if (n <= 0) return { single: 0, double: 0, triple: 0, quad: 0 };
  const cleanMode = (mode || 'Triple').toLowerCase();

  if (cleanMode.includes('single')) {
    return { single: n, double: 0, triple: 0, quad: 0 };
  } else if (cleanMode.includes('double')) {
    return { single: n % 2, double: Math.floor(n / 2), triple: 0, quad: 0 };
  } else if (cleanMode.includes('triple')) {
    const rem = n % 3;
    if (rem === 0) return { single: 0, double: 0, triple: Math.floor(n / 3), quad: 0 };
    if (rem === 1) {
      if (n >= 4) return { single: 0, double: 2, triple: Math.floor((n - 4) / 3), quad: 0 };
      return { single: 1, double: 0, triple: 0, quad: 0 };
    }
    return { single: 0, double: 1, triple: Math.floor(n / 3), quad: 0 };
  } else if (cleanMode.includes('quad')) {
    const rem = n % 4;
    if (rem === 0) return { single: 0, double: 0, triple: 0, quad: Math.floor(n / 4) };
    if (rem === 1) {
      if (n >= 5) return { single: 0, double: 1, triple: 1, quad: Math.floor((n - 5) / 4) };
      return { single: 1, double: 0, triple: 0, quad: 0 };
    }
    if (rem === 2) return { single: 0, double: 1, triple: 0, quad: Math.floor(n / 4) };
    return { single: 0, double: 0, triple: 1, quad: Math.floor(n / 4) };
  }
  return { single: 0, double: 0, triple: 0, quad: 0 };
}

export function calculateTotalRooms(p = {}, params = {}) {
  const gMode = params.girls_room_type || p.girls_room_type || p.student_room_type || 'Triple';
  const bMode = params.boys_room_type || p.boys_room_type || p.student_room_type || 'Triple';
  const ffMode = params.female_faculty_room_type || p.female_faculty_room_type || p.faculty_room_type || 'Double';
  const mfMode = params.male_faculty_room_type || p.male_faculty_room_type || p.faculty_room_type || 'Double';
  const fsMode = params.female_staff_room_type || p.female_staff_room_type || p.staff_room_type || 'Single';
  const msMode = params.male_staff_room_type || p.male_staff_room_type || p.staff_room_type || 'Single';

  const girls = allocateGroupRooms(p.girls_count, gMode);
  const boys = allocateGroupRooms(p.boys_count, bMode);
  const femaleFac = allocateGroupRooms(p.female_faculty_count, ffMode);
  const maleFac = allocateGroupRooms(p.male_faculty_count, mfMode);
  const femaleStaff = allocateGroupRooms(p.female_staff_count, fsMode);
  const maleStaff = allocateGroupRooms(p.male_staff_count, msMode);
  const managers = allocateGroupRooms(p.tour_managers_count, 'Single');
  const guides = allocateGroupRooms(p.local_guides_count, 'Single');

  const single = girls.single + boys.single + femaleFac.single + maleFac.single + femaleStaff.single + maleStaff.single + managers.single + guides.single;
  const double = girls.double + boys.double + femaleFac.double + maleFac.double + femaleStaff.double + maleStaff.double + managers.double + guides.double;
  const triple = girls.triple + boys.triple + femaleFac.triple + maleFac.triple + femaleStaff.triple + maleStaff.triple + managers.triple + guides.triple;
  const quad = girls.quad + boys.quad + femaleFac.quad + maleFac.quad + femaleStaff.quad + maleStaff.quad + managers.quad + guides.quad;
  const total_rooms = single + double + triple + quad;

  return {
    breakdown: {
      girls,
      boys,
      female_faculty: femaleFac,
      male_faculty: maleFac,
      female_staff: femaleStaff,
      male_staff: maleStaff,
      tour_managers: managers,
      local_guides: guides,
    },
    totals: { single, double, triple, quad, total_rooms }
  };
}

// Financial Recalculation matching backend cost_calculator.py
export function recalculateCostSummary(trip) {
  const currency = trip?.basic_info?.currency || 'INR';
  const exchangeRate = parseFloat(trip?.basic_info?.exchange_rate) || 1.0;
  const isDomestic = trip?.category_id === 1;

  // Direct line items
  const travelCost = (trip.travel_segments || []).reduce((acc, seg) => acc + (parseFloat(seg.total_cost) || 0), 0);
  const accomCost = (trip.accommodations || []).reduce((acc, a) => acc + (parseFloat(a.total_room_cost) || 0), 0);
  const mealsCost = (trip.meals || []).reduce((acc, m) => acc + (parseFloat(m.total_cost) || 0), 0);
  const activitiesCost = (trip.activities || []).reduce((acc, a) => acc + (parseFloat(a.total_cost) || 0), 0);
  const visaCost = (trip.visas || []).reduce((acc, v) => acc + (parseFloat(v.total_cost) || 0), 0);
  const insuranceCost = (trip.insurances || []).reduce((acc, i) => acc + (parseFloat(i.total_cost) || 0), 0);
  const directCostsSum = travelCost + accomCost + mealsCost + activitiesCost + visaCost + insuranceCost;
  const overheadsCost = (trip.overheads || []).reduce((acc, o) => acc + (parseFloat(o.total_cost) || 0), 0);

  let bucketFC = 0;
  let bucketFC_INR = 0;
  let bucketINR = 0;
  let netCost = 0;

  if (currency !== 'INR') {
    bucketFC = directCostsSum;
    bucketFC_INR = bucketFC * exchangeRate;
    bucketINR = overheadsCost;
    netCost = bucketFC_INR + bucketINR;
  } else {
    bucketFC = 0;
    bucketFC_INR = 0;
    bucketINR = directCostsSum + overheadsCost;
    netCost = bucketINR;
  }

  const existing = trip.cost_summary || {};
  const marginType = existing.margin_type || 'percentage';
  let marginPct = parseFloat(existing.margin_percentage !== undefined ? existing.margin_percentage : 10);
  let marginAmt = parseFloat(existing.margin_amount !== undefined ? existing.margin_amount : 0);

  if (marginType === 'amount') {
    marginPct = netCost > 0 ? (marginAmt / netCost) * 100 : 0;
  } else {
    marginAmt = netCost * (marginPct / 100);
  }

  const quotedCost = netCost + marginAmt;
  const gstPct = parseFloat(existing.gst_percentage !== undefined ? existing.gst_percentage : 5);
  const gstAmt = quotedCost * (gstPct / 100);
  const postGstTotal = quotedCost + gstAmt;

  const tcsType = existing.tcs_type || 'percentage';
  let tcsPct = parseFloat(existing.tcs_percentage !== undefined ? existing.tcs_percentage : 0);
  let tcsAmt = parseFloat(existing.tcs_amount !== undefined ? existing.tcs_amount : 0);

  if (isDomestic) {
    tcsPct = 0;
    tcsAmt = 0;
  } else {
    if (tcsType === 'amount') {
      tcsPct = postGstTotal > 0 ? (tcsAmt / postGstTotal) * 100 : 0;
    } else {
      tcsAmt = postGstTotal * (tcsPct / 100);
    }
  }

  const grandTotal = postGstTotal + tcsAmt;

  // Payable count
  const p = trip.participants || {};
  const studentsCount = (parseInt(p.girls_count) || 0) + (parseInt(p.boys_count) || 0);
  const adultsCount = (parseInt(p.female_faculty_count) || 0) + (parseInt(p.male_faculty_count) || 0);
  const isCommercialOrFit = [2, 3].includes(trip.type_id);
  const defaultPayable = isCommercialOrFit ? (studentsCount + adultsCount) : studentsCount;
  const payableCount = parseInt(existing.payable_count) || defaultPayable || 1;

  const costPerStudentBeforeTax = payableCount > 0 ? (netCost / payableCount) : 0;
  const costPerStudent = payableCount > 0 ? (grandTotal / payableCount) : 0;

  return {
    ...existing,
    total_direct_costs: Math.round(directCostsSum * 100) / 100,
    overheads_cost: Math.round(overheadsCost * 100) / 100,
    subtotal: Math.round(netCost * 100) / 100,
    margin_type: marginType,
    margin_percentage: Math.round(marginPct * 100) / 100,
    margin_amount: Math.round(marginAmt * 100) / 100,
    quoted_cost: Math.round(quotedCost * 100) / 100,
    gst_percentage: Math.round(gstPct * 100) / 100,
    gst_amount: Math.round(gstAmt * 100) / 100,
    tcs_type: tcsType,
    tcs_percentage: Math.round(tcsPct * 100) / 100,
    tcs_amount: Math.round(tcsAmt * 100) / 100,
    grand_total: Math.round(grandTotal * 100) / 100,
    payable_count: payableCount,
    total_students: studentsCount,
    cost_per_student: Math.round(costPerStudent * 100) / 100,
    cost_per_payable_pax: Math.round(costPerStudent * 100) / 100,
    cost_per_student_before_tax: Math.round(costPerStudentBeforeTax * 100) / 100,
    cost_per_payable_pax_before_tax: Math.round(costPerStudentBeforeTax * 100) / 100,
    bucket_foreign_amount: Math.round(bucketFC * 100) / 100,
    bucket_inr_amount: Math.round(bucketINR * 100) / 100,
    net_profit: Math.round(marginAmt * 100) / 100,
  };
}

// Pre-seeded sample trips for instant testing
const SEED_TRIPS = [
  {
    id: 1,
    trip_name: 'Singapore Science Immersion 2026',
    client_name: 'National Public School',
    duration_days: 6,
    duration_nights: 5,
    category_id: 2,
    type_id: 1,
    planning_mode_id: 1,
    is_dmc: false,
    status: 'Draft',
    version: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    basic_info: {
      hotel_category: 'Standard',
      meal_plan: 'Full Board',
      vehicle_type: 'Luxury Coach',
      currency: 'INR',
      exchange_rate: 1.0,
      travel_start_date: '2026-12-10',
      travel_end_date: '2026-12-15',
      primary_destination: 'Singapore',
      origin_city: 'Mumbai',
      special_instructions: 'Pure Vegetarian meals required for 10 students'
    },
    participants: {
      girls_count: 15,
      boys_count: 15,
      female_faculty_count: 2,
      male_faculty_count: 2,
      female_staff_count: 0,
      male_staff_count: 0,
      tour_managers_count: 1,
      local_guides_count: 1,
      student_room_type: 'Triple',
      faculty_room_type: 'Double',
      staff_room_type: 'Single',
      girls_room_type: 'Triple',
      boys_room_type: 'Triple',
      female_faculty_room_type: 'Double',
      male_faculty_room_type: 'Double',
      female_staff_room_type: 'Single',
      male_staff_room_type: 'Single',
      foc_count: 1,
      foc_room_type: 'Single'
    },
    travel_segments: [
      {
        id: 1,
        transport_type: 'Flight',
        name: 'Mumbai to Singapore (Round Trip)',
        route: 'BOM - SIN - BOM',
        currency: 'INR',
        exchange_rate: 1.0,
        fare_per_person: 28500,
        number_of_seats: 35,
        total_cost: 997500,
        sub_items: [
          { type: 'Student / Faculty Airfare', fare: 28500, count: 35, total: 997500 }
        ]
      },
      {
        id: 2,
        transport_type: 'Bus',
        name: 'Airport & City Transfers',
        currency: 'INR',
        exchange_rate: 1.0,
        fare_per_person: 0,
        number_of_seats: 45,
        total_cost: 120000,
        sub_items: [],
        paxPerBus: 45,
        totalPaxAllocated: 35,
        busCount: 1,
        costPerBus: 120000,
        busTotalCost: 120000,
        pricingMode: 'per_bus'
      }
    ],
    accommodations: [
      {
        id: 1,
        hotel_name: 'Hotel Boss Singapore',
        nights: 5,
        check_in: '2026-12-10',
        check_out: '2026-12-15',
        student_room_type: 'Triple',
        single_rooms_count: 2,
        double_rooms_count: 2,
        triple_rooms_count: 10,
        single_room_cost: 7500,
        double_room_cost: 8500,
        triple_room_cost: 10500,
        meal_included: true,
        cost_per_room_night: 0,
        total_room_cost: 685000
      }
    ],
    meals: [
      {
        id: 1,
        day_number: 1,
        meal_type: 'Indian Buffet Dinner',
        cost_per_person: 900,
        pax_count: 35,
        total_cost: 31500
      }
    ],
    activities: [
      {
        id: 1,
        day_number: 2,
        activity_name: 'Universal Studios Singapore Full Day Pass',
        cost_per_person: 4800,
        pax_count: 35,
        total_cost: 168000
      },
      {
        id: 2,
        day_number: 3,
        activity_name: 'Science Centre & Omni-Theatre Entrance',
        cost_per_person: 1400,
        pax_count: 35,
        total_cost: 49000
      }
    ],
    visas: [
      {
        id: 1,
        country: 'Singapore e-Visa',
        per_person_cost: 2500,
        total_applicants: 35,
        total_cost: 87500
      }
    ],
    insurances: [
      {
        id: 1,
        provider: 'Overseas Student Travel Insurance (USD 50k cover)',
        per_person_cost: 650,
        total_insured: 35,
        total_cost: 22750
      }
    ],
    overheads: [
      {
        id: 1,
        item_name: 'Tour Director & Admin Overheads',
        cost: 35000,
        total_cost: 35000,
        notes: 'Local mobile SIMs, emergency medical kit, staff per diem'
      }
    ],
    cost_summary: {
      margin_percentage: 10,
      margin_type: 'percentage',
      gst_percentage: 5,
      tcs_percentage: 5,
      tcs_type: 'percentage',
      payable_count: 30
    }
  },
  {
    id: 2,
    trip_name: 'Hong Kong Educational Immersion (DMC)',
    client_name: 'Global Academy',
    duration_days: 8,
    duration_nights: 7,
    category_id: 2,
    type_id: 2,
    planning_mode_id: 2,
    is_dmc: true,
    status: 'Draft',
    version: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    basic_info: {
      hotel_category: 'Standard',
      meal_plan: 'Full Board',
      vehicle_type: 'Luxury Coach',
      currency: 'USD',
      exchange_rate: 96,
      travel_start_date: '2026-12-06',
      travel_end_date: '2026-12-13',
      primary_destination: 'Hong Kong',
      origin_city: 'Delhi',
      special_instructions: ''
    },
    participants: {
      girls_count: 15,
      boys_count: 15,
      female_faculty_count: 2,
      male_faculty_count: 2,
      female_staff_count: 0,
      male_staff_count: 0,
      tour_managers_count: 1,
      local_guides_count: 0,
      student_room_type: 'Triple',
      faculty_room_type: 'Double',
      staff_room_type: 'Single',
      girls_room_type: 'Triple',
      boys_room_type: 'Triple',
      female_faculty_room_type: 'Double',
      male_faculty_room_type: 'Double',
      female_staff_room_type: 'Single',
      male_staff_room_type: 'Single',
      foc_count: 0,
      foc_room_type: 'Single'
    },
    travel_segments: [],
    accommodations: [
      {
        id: 1,
        hotel_name: 'Hong Kong DMC Land Package',
        nights: 7,
        student_room_type: 'Triple',
        is_dmc_card: true,
        single_rooms_count: 1,
        double_rooms_count: 2,
        triple_rooms_count: 10,
        single_room_cost: 0,
        double_room_cost: 0,
        triple_room_cost: 0,
        total_room_cost: 19479.19,
        dmc_pax_tier: '30-34 Pax',
        dmc_per_student_cost: 572.92,
        dmc_single_supplement_cost: 350.0,
        dmc_faculty_rate: 572.92
      }
    ],
    meals: [],
    activities: [],
    visas: [],
    insurances: [],
    overheads: [],
    cost_summary: {
      margin_percentage: 10,
      margin_type: 'percentage',
      gst_percentage: 5,
      tcs_percentage: 5,
      tcs_type: 'percentage',
      payable_count: 30
    }
  }
];

// Initialize pre-calculated summaries for seed trips
SEED_TRIPS.forEach(t => {
  t.cost_summary = recalculateCostSummary(t);
});

// Storage helper functions
export function getStoredTrips() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_TRIPS));
      return SEED_TRIPS;
    }
    const trips = JSON.parse(raw);
    return Array.isArray(trips) && trips.length > 0 ? trips : SEED_TRIPS;
  } catch (e) {
    return SEED_TRIPS;
  }
}

export function saveStoredTrips(trips) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trips));
  } catch (e) {
    console.error('Error saving trips to localStorage:', e);
  }
}

// Mock Request Handler
export async function handleMockRequest(endpoint, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(options.body) : {};
  const trips = getStoredTrips();

  // 1. Auth endpoints
  if (endpoint.includes('/auth/me')) {
    return {
      id: 1,
      email: 'admin@vexplore.com',
      full_name: 'V-Explore Admin',
      is_active: true,
      roles: [{ id: 1, name: 'Super Admin' }]
    };
  }
  if (endpoint.includes('/auth/login')) {
    return { access_token: 'demo_token', token_type: 'bearer' };
  }

  // 2. Classifications
  if (endpoint.includes('/classifications/categories')) return INITIAL_CATEGORIES;
  if (endpoint.includes('/classifications/types')) return INITIAL_TYPES;
  if (endpoint.includes('/classifications/planning-modes')) return INITIAL_PLANNING_MODES;

  // 3. Room calculation
  const roomCalcMatch = endpoint.match(/\/trips\/(\d+)\/room-allocation\/calculate/);
  if (roomCalcMatch) {
    const tripId = parseInt(roomCalcMatch[1]);
    const trip = trips.find(t => t.id === tripId);
    return calculateTotalRooms(trip?.participants || {}, body);
  }

  // 4. Trip list & creation
  if (endpoint === '/trips/' || endpoint.startsWith('/trips/?')) {
    if (method === 'GET') {
      const url = new URL(`http://localhost${endpoint}`);
      const search = url.searchParams.get('search')?.toLowerCase();
      const status = url.searchParams.get('status');
      return trips.filter(t => {
        if (search && !t.trip_name.toLowerCase().includes(search) && !t.client_name?.toLowerCase().includes(search)) return false;
        if (status && t.status !== status) return false;
        return true;
      });
    }

    if (method === 'POST') {
      const newId = Date.now();
      const newTrip = {
        id: newId,
        trip_name: body.trip_name || 'New Trip Cost Sheet',
        client_name: body.client_name || '',
        duration_days: body.duration_nights ? body.duration_nights + 1 : 1,
        duration_nights: body.duration_nights || 0,
        category_id: body.category_id || 2,
        type_id: body.type_id || 1,
        planning_mode_id: body.planning_mode_id || null,
        is_dmc: !!body.is_dmc,
        status: 'Draft',
        version: 1,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        basic_info: {
          hotel_category: 'Standard',
          meal_plan: 'Full Board',
          vehicle_type: 'Luxury Coach',
          currency: body.currency || 'INR',
          exchange_rate: body.exchange_rate || 1.0,
          travel_start_date: body.travel_start_date || '',
          travel_end_date: body.travel_end_date || '',
          primary_destination: body.primary_destination || '',
          origin_city: body.origin_city || '',
          special_instructions: ''
        },
        participants: {
          girls_count: 0,
          boys_count: 0,
          female_faculty_count: 0,
          male_faculty_count: 0,
          female_staff_count: 0,
          male_staff_count: 0,
          tour_managers_count: 0,
          local_guides_count: 0,
          student_room_type: 'Triple',
          faculty_room_type: 'Double',
          staff_room_type: 'Single',
          girls_room_type: 'Triple',
          boys_room_type: 'Triple',
          female_faculty_room_type: 'Double',
          male_faculty_room_type: 'Double',
          female_staff_room_type: 'Single',
          male_staff_room_type: 'Single',
          foc_count: 0,
          foc_room_type: 'Single'
        },
        travel_segments: [],
        accommodations: [],
        meals: [],
        activities: [],
        visas: [],
        insurances: [],
        overheads: [],
        cost_summary: {
          total_direct_costs: 0,
          overheads_cost: 0,
          subtotal: 0,
          margin_percentage: 10,
          margin_amount: 0,
          margin_type: 'percentage',
          gst_percentage: 5,
          gst_amount: 0,
          tcs_percentage: 0,
          tcs_amount: 0,
          tcs_type: 'percentage',
          grand_total: 0,
          total_students: 0,
          payable_count: 0,
          cost_per_student: 0,
          cost_per_student_before_tax: 0,
          cost_per_payable_pax_before_tax: 0,
          net_profit: 0
        }
      };
      trips.unshift(newTrip);
      saveStoredTrips(trips);
      return newTrip;
    }
  }

  // 5. Trip step updates
  const tripSubMatch = endpoint.match(/\/trips\/(\d+)(?:\/(.*))?$/);
  if (tripSubMatch) {
    const tripId = parseInt(tripSubMatch[1]);
    const subRoute = tripSubMatch[2];
    const index = trips.findIndex(t => t.id === tripId);
    if (index === -1) {
      // If trip not found, create a fallback trip so UI doesn't break
      const fallbackTrip = { ...SEED_TRIPS[0], id: tripId };
      trips.push(fallbackTrip);
      saveStoredTrips(trips);
      return fallbackTrip;
    }

    const trip = trips[index];

    if (!subRoute) {
      if (method === 'GET') return trip;
      if (method === 'PUT') {
        Object.assign(trip, body, { updated_at: new Date().toISOString() });
        trip.cost_summary = recalculateCostSummary(trip);
        trips[index] = trip;
        saveStoredTrips(trips);
        return trip;
      }
      if (method === 'DELETE') {
        trips.splice(index, 1);
        saveStoredTrips(trips);
        return { success: true };
      }
    }

    if (subRoute === 'basic-info') {
      trip.basic_info = { ...(trip.basic_info || {}), ...body };
      if (body.travel_start_date && body.travel_end_date) {
        const start = new Date(body.travel_start_date);
        const end = new Date(body.travel_end_date);
        const diffDays = Math.round((end - start) / (1000 * 3600 * 24));
        trip.duration_nights = diffDays >= 0 ? diffDays : 0;
        trip.duration_days = trip.duration_nights + 1;
      }
      trip.cost_summary = recalculateCostSummary(trip);
    } else if (subRoute === 'participants') {
      trip.participants = { ...(trip.participants || {}), ...body };
      trip.cost_summary = recalculateCostSummary(trip);
    } else if (subRoute === 'travel-segments') {
      trip.travel_segments = Array.isArray(body) ? body : [];
      trip.cost_summary = recalculateCostSummary(trip);
    } else if (subRoute === 'accommodations') {
      trip.accommodations = Array.isArray(body) ? body : [];
      trip.cost_summary = recalculateCostSummary(trip);
    } else if (subRoute === 'meals') {
      trip.meals = Array.isArray(body) ? body : [];
      trip.cost_summary = recalculateCostSummary(trip);
    } else if (subRoute === 'activities') {
      trip.activities = Array.isArray(body) ? body : [];
      trip.cost_summary = recalculateCostSummary(trip);
    } else if (subRoute === 'visas') {
      trip.visas = Array.isArray(body) ? body : [];
      trip.cost_summary = recalculateCostSummary(trip);
    } else if (subRoute === 'insurances') {
      trip.insurances = Array.isArray(body) ? body : [];
      trip.cost_summary = recalculateCostSummary(trip);
    } else if (subRoute === 'overheads') {
      trip.overheads = Array.isArray(body) ? body : [];
      trip.cost_summary = recalculateCostSummary(trip);
    } else if (subRoute === 'cost-summary') {
      trip.cost_summary = { ...(trip.cost_summary || {}), ...body };
    } else if (subRoute === 'approvals') {
      trip.status = body.status || 'Approved';
      trip.approvals = trip.approvals || [];
      trip.approvals.push({
        id: Date.now(),
        status: trip.status,
        comment: body.comment || '',
        created_at: new Date().toISOString()
      });
    }

    trip.updated_at = new Date().toISOString();
    trips[index] = trip;
    saveStoredTrips(trips);
    return trip;
  }

  // 6. Users & Admin
  if (endpoint.includes('/users')) {
    if (method === 'GET') {
      return [
        {
          id: 1,
          email: 'admin@vexplore.com',
          full_name: 'V-Explore Admin',
          is_active: true,
          roles: [{ id: 1, name: 'Super Admin' }]
        }
      ];
    }
    if (method === 'POST') {
      return { id: Date.now(), ...body, is_active: true, roles: [{ id: 3, name: 'Operator' }] };
    }
    if (method === 'DELETE') {
      return { success: true };
    }
  }

  // 7. Audit & Changes
  if (endpoint.includes('/audit') || endpoint.includes('/changes')) {
    return [];
  }

  return { success: true };
}
