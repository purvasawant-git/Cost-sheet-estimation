/**
 * Email Automation Client Service
 * Dispatches automated notifications for workflow triggers:
 * 1. Submission for Review (Operator -> Super Admin)
 * 2. Revision Request with Note (Super Admin -> Operator)
 * 3. Approval Confirmation (Super Admin -> Operator)
 */
import { 
  getPendingReviewEmailTemplate, 
  getRevisionRequiredEmailTemplate, 
  getApprovedEmailTemplate, 
  SENDER_EMAIL, 
  SENDER_NAME 
} from './emailTemplates';

export const emailService = {
  senderEmail: SENDER_EMAIL,
  senderName: SENDER_NAME,

  /**
   * Generates email payload for pending review trigger
   */
  createPendingReviewNotification(trip, operator) {
    const template = getPendingReviewEmailTemplate({ trip, operator });
    return {
      from: `${this.senderName} <${this.senderEmail}>`,
      to: 'admin@vexplore.com',
      subject: template.subject,
      html: template.html,
      type: 'action_required',
      timestamp: new Date().toISOString()
    };
  },

  /**
   * Generates email payload for revision request trigger
   */
  createRevisionRequiredNotification(trip, approver, comment) {
    const template = getRevisionRequiredEmailTemplate({ trip, approver, comment });
    return {
      from: `${this.senderName} <${this.senderEmail}>`,
      to: trip.created_by?.email || 'operator@vexplore.com',
      subject: template.subject,
      html: template.html,
      type: 'action_required',
      comment: comment,
      timestamp: new Date().toISOString()
    };
  },

  /**
   * Generates email payload for approved trigger
   */
  createApprovedNotification(trip, approver) {
    const template = getApprovedEmailTemplate({ trip, approver });
    return {
      from: `${this.senderName} <${this.senderEmail}>`,
      to: trip.created_by?.email || 'operator@vexplore.com',
      subject: template.subject,
      html: template.html,
      type: 'notification',
      timestamp: new Date().toISOString()
    };
  }
};

export default emailService;
