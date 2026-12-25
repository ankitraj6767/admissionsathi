import 'server-only';
import { Lead, type LeadDoc } from '@/db/models/lead.model';
import { findLean } from '@/db/repositories/base.repository';

export type OwnerLoanEnquiryRow = Pick<LeadDoc, '_id' | 'reference' | 'status' | 'createdAt' | 'updatedAt'>;

/** Exact account ownership, never matching guest email/phone or a reference
 * supplied by a caller. No CRM notes, contacts, score, assigned staff or keys. */
export async function listOwnerLoanEnquiries(ownerId: string, limit = 30): Promise<OwnerLoanEnquiryRow[]> {
    if (!/^[a-f0-9]{24}$/i.test(ownerId)) throw new Error('Account enquiries are unavailable.');
    const bounded = Number.isFinite(limit) ? Math.max(1, Math.min(50, Math.floor(limit))) : 30;
    return findLean<LeadDoc>(Lead, { user: ownerId, source: 'loan_enquiry', isDeleted: { $ne: true } }, {
        projection: '_id reference status createdAt updatedAt',
        sort: { createdAt: -1, _id: -1 }, limit: bounded,
    });
}
