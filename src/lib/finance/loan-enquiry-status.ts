/** Translate only our own CRM progress. These records are enquiries to
 * Admission Sathi, never lender applications, decisions or commitments. */
export function loanEnquiryStage(status: unknown, withdrawn = false): { label: string; detail: string } {
    if (withdrawn) return { label: 'Withdrawn by you', detail: 'This internal guidance enquiry is closed at your request. Your record remains; no lender application or counselling booking is cancelled by this withdrawal.' };
    switch (status) {
        case 'new': return { label: 'Enquiry recorded', detail: 'A request is recorded. No response time or contact is confirmed.' };
        case 'contacted': return { label: 'Contact stage recorded', detail: 'The enquiry was marked at the contact stage. This is not proof a message was delivered.' };
        case 'qualified': return { label: 'Team review stage recorded', detail: 'An internal review stage is recorded, not lender eligibility or qualification.' };
        case 'session_scheduled':
        case 'session_completed': return { label: 'Guidance stage recorded', detail: 'A guidance stage is recorded. Check your counselling bookings separately for any actual appointment.' };
        case 'follow_up': return { label: 'Follow-up stage recorded', detail: 'A follow-up stage is recorded. Response timing is not guaranteed.' };
        case 'closed': return { label: 'Team closed enquiry', detail: 'The internal enquiry is closed. No lender approval, rejection or payout is established.' };
        case 'converted':
        case 'lost': return { label: 'Team outcome recorded', detail: 'Our enquiry workflow records an outcome. No lender approval, rejection or payout is established.' };
        default: return { label: 'Status not recorded', detail: 'No recognised enquiry stage is available. Contact support with your reference if needed.' };
    }
}

export function safeLoanEnquiryReference(value: unknown): string | null {
    return typeof value === 'string' && /^[A-Za-z0-9-]{1,32}$/.test(value) ? value : null;
}
