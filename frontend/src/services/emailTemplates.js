/**
 * V-Explore Unified Email Notification Templates
 * Sender: notifications@vexplore.com
 * Categorization: Action Required vs. Informational Notification
 */

export const SENDER_EMAIL = "notifications@vexplore.com";
export const SENDER_NAME = "V-Explore Cost Sheet Portal";

/**
 * Generates an Action Required Email for Super Admin when Operator submits a trip.
 */
export function getPendingReviewEmailTemplate({ trip, operator, portalUrl = "http://localhost:5173" }) {
  const subject = `[ACTION REQUIRED] Cost Sheet Pending Review: ${trip.trip_name}`;
  const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #FAF8F5; margin: 0; padding: 24px; color: #1E293B; }
    .card { background: #FFFFFF; max-width: 600px; margin: 0 auto; border-radius: 16px; border: 1px solid #EEE9DF; padding: 32px; box-shadow: 0 4px 6px rgba(0,0,0,0.02); }
    .header { border-bottom: 2px solid #FEF08A; padding-bottom: 16px; margin-bottom: 20px; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 9999px; font-size: 11px; font-weight: 700; text-transform: uppercase; background-color: #FEF3C7; color: #92400E; }
    .title { font-size: 20px; font-weight: 800; color: #10264B; margin: 12px 0 4px 0; }
    .kpi-table { width: 100%; border-collapse: collapse; margin: 20px 0; background: #F8FAFC; border-radius: 12px; overflow: hidden; font-size: 13px; }
    .kpi-table td { padding: 12px 16px; border-bottom: 1px solid #E2E8F0; }
    .kpi-label { color: #64748B; font-weight: 600; width: 40%; }
    .kpi-val { font-weight: 700; color: #0F172A; text-align: right; }
    .btn { display: inline-block; background-color: #FACC15; color: #1E293B; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 12px; text-decoration: none; margin-top: 16px; }
    .footer { font-size: 11px; color: #94A3B8; margin-top: 24px; text-align: center; border-top: 1px solid #F1F5F9; padding-top: 16px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <span class="badge">Action Required · Approval Needed</span>
      <h1 class="title">${trip.trip_name}</h1>
      <p style="margin: 0; font-size: 13px; color: #64748B;">Submitted by <strong>${operator?.full_name || 'Operator'}</strong> (${operator?.email || 'operator@vexplore.com'})</p>
    </div>

    <p style="font-size: 14px; line-height: 1.5; color: #334155;">
      A new travel cost sheet has been prepared and submitted for your executive review and sign-off.
    </p>

    <table class="kpi-table">
      <tr>
        <td class="kpi-label">Trip Category & Type:</td>
        <td class="kpi-val">${trip.category?.name || 'International'} · ${trip.trip_type?.name || 'Commercial Trip'}</td>
      </tr>
      <tr>
        <td class="kpi-label">Duration:</td>
        <td class="kpi-val">${trip.duration_nights || 0} Nights / ${trip.duration_days || 1} Days</td>
      </tr>
      <tr>
        <td class="kpi-label">Total Pax (Paying):</td>
        <td class="kpi-val">${trip.cost_summary?.payable_count || trip.cost_summary?.total_students || 0} Pax</td>
      </tr>
      <tr>
        <td class="kpi-label">Quoted Package Total:</td>
        <td class="kpi-val" style="color: #047857; font-size: 16px;">₹${Number(trip.cost_summary?.grand_total || 0).toLocaleString('en-IN')}</td>
      </tr>
    </table>

    <div style="text-align: center;">
      <a href="${portalUrl}" class="btn">Open Cost Sheet to Review & Approve</a>
    </div>

    <div class="footer">
      This is an automated notification sent from ${SENDER_EMAIL}.
    </div>
  </div>
</body>
</html>
  `;
  return { subject, html };
}

/**
 * Generates an Action Required Email for Operator when Super Admin requests revision.
 */
export function getRevisionRequiredEmailTemplate({ trip, approver, comment, portalUrl = "http://localhost:5173" }) {
  const subject = `[ACTION REQUIRED] Revision Requested on: ${trip.trip_name}`;
  const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #FAF8F5; margin: 0; padding: 24px; color: #1E293B; }
    .card { background: #FFFFFF; max-width: 600px; margin: 0 auto; border-radius: 16px; border: 1px solid #EEE9DF; padding: 32px; box-shadow: 0 4px 6px rgba(0,0,0,0.02); }
    .header { border-bottom: 2px solid #F59E0B; padding-bottom: 16px; margin-bottom: 20px; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 9999px; font-size: 11px; font-weight: 700; text-transform: uppercase; background-color: #FEF3C7; color: #B45309; }
    .title { font-size: 20px; font-weight: 800; color: #10264B; margin: 12px 0 4px 0; }
    .note-box { background-color: #FFFBEB; border-left: 4px solid #F59E0B; padding: 16px; border-radius: 8px; margin: 20px 0; font-size: 14px; color: #92400E; font-weight: 500; }
    .btn { display: inline-block; background-color: #FACC15; color: #1E293B; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 12px; text-decoration: none; margin-top: 16px; }
    .footer { font-size: 11px; color: #94A3B8; margin-top: 24px; text-align: center; border-top: 1px solid #F1F5F9; padding-top: 16px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <span class="badge">Action Required · Revision Requested</span>
      <h1 class="title">${trip.trip_name}</h1>
      <p style="margin: 0; font-size: 13px; color: #64748B;">Reviewed by <strong>${approver?.full_name || 'Super Admin'}</strong></p>
    </div>

    <p style="font-size: 14px; line-height: 1.5; color: #334155;">
      Your cost sheet requires revisions before final approval. Please review the note below, apply the necessary adjustments in the portal, and resubmit for approval.
    </p>

    <div class="note-box">
      <strong>Super Admin Note:</strong><br/>
      "${comment || 'Please review parameters and adjust margins/costs accordingly.'}"
    </div>

    <div style="text-align: center;">
      <a href="${portalUrl}" class="btn">Open & Revise Cost Sheet</a>
    </div>

    <div class="footer">
      Sent from unified mailer: ${SENDER_EMAIL}.
    </div>
  </div>
</body>
</html>
  `;
  return { subject, html };
}

/**
 * Generates an Informational Notification Email when Cost Sheet is Approved.
 */
export function getApprovedEmailTemplate({ trip, approver, portalUrl = "http://localhost:5173" }) {
  const subject = `[APPROVED] Cost Sheet Approved: ${trip.trip_name}`;
  const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #FAF8F5; margin: 0; padding: 24px; color: #1E293B; }
    .card { background: #FFFFFF; max-width: 600px; margin: 0 auto; border-radius: 16px; border: 1px solid #EEE9DF; padding: 32px; box-shadow: 0 4px 6px rgba(0,0,0,0.02); }
    .header { border-bottom: 2px solid #10B981; padding-bottom: 16px; margin-bottom: 20px; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 9999px; font-size: 11px; font-weight: 700; text-transform: uppercase; background-color: #D1FAE5; color: #065F46; }
    .title { font-size: 20px; font-weight: 800; color: #10264B; margin: 12px 0 4px 0; }
    .kpi-table { width: 100%; border-collapse: collapse; margin: 20px 0; background: #F8FAFC; border-radius: 12px; overflow: hidden; font-size: 13px; }
    .kpi-table td { padding: 12px 16px; border-bottom: 1px solid #E2E8F0; }
    .kpi-label { color: #64748B; font-weight: 600; width: 40%; }
    .kpi-val { font-weight: 700; color: #0F172A; text-align: right; }
    .btn { display: inline-block; background-color: #10264B; color: #FFFFFF; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 12px; text-decoration: none; margin-top: 16px; }
    .footer { font-size: 11px; color: #94A3B8; margin-top: 24px; text-align: center; border-top: 1px solid #F1F5F9; padding-top: 16px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <span class="badge">Official Approval · Sign-Off Complete</span>
      <h1 class="title">${trip.trip_name}</h1>
      <p style="margin: 0; font-size: 13px; color: #64748B;">Approved by <strong>${approver?.full_name || 'Super Admin'}</strong></p>
    </div>

    <p style="font-size: 14px; line-height: 1.5; color: #334155;">
      Great news! The cost sheet has been officially reviewed, signed off, and approved. It is now finalized and ready for client delivery.
    </p>

    <table class="kpi-table">
      <tr>
        <td class="kpi-label">Final Package Total:</td>
        <td class="kpi-val" style="color: #047857; font-size: 16px;">₹${Number(trip.cost_summary?.grand_total || 0).toLocaleString('en-IN')}</td>
      </tr>
      <tr>
        <td class="kpi-label">Price Per Pax (Before Tax):</td>
        <td class="kpi-val">₹${Number(trip.cost_summary?.cost_per_student_before_tax || trip.cost_summary?.cost_per_payable_pax_before_tax || (trip.cost_summary?.quoted_cost && trip.cost_summary?.payable_count ? (trip.cost_summary.quoted_cost / trip.cost_summary.payable_count) : 0)).toLocaleString('en-IN')}</td>
      </tr>
      <tr>
        <td class="kpi-label">Price Per Pax (After Tax):</td>
        <td class="kpi-val" style="font-weight: bold; color: #10264B;">₹${Number(trip.cost_summary?.cost_per_payable_pax || trip.cost_summary?.cost_per_student || 0).toLocaleString('en-IN')}</td>
      </tr>
      <tr>
        <td class="kpi-label">Net Profit:</td>
        <td class="kpi-val" style="color: #0284C7;">₹${Number(trip.cost_summary?.net_profit || trip.cost_summary?.margin_amount || 0).toLocaleString('en-IN')}</td>
      </tr>
    </table>

    <div style="text-align: center;">
      <a href="${portalUrl}" class="btn">View & Download Final Excel (.xlsx)</a>
    </div>

    <div class="footer">
      Sent from unified mailer: ${SENDER_EMAIL}.
    </div>
  </div>
</body>
</html>
  `;
  return { subject, html };
}
