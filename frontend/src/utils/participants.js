/**
 * Single source of truth for calculating total participant headcount
 * from the Participants tab across all steps.
 */
export function getRosterTotalPax(trip) {
  const p = trip?.participants;
  if (!p) return 0;
  const students = Number(p.girls_count || 0) + Number(p.boys_count || 0);
  const faculty = Number(p.female_faculty_count || 0) + Number(p.male_faculty_count || 0);
  const staff =
    Number(p.female_staff_count ?? p.tour_managers_count ?? 0) +
    Number(p.male_staff_count ?? p.local_guides_count ?? 0);
  const sum = students + faculty + staff;
  return sum > 0 ? sum : (Number(p.total_pax || 0) || 0);
}
