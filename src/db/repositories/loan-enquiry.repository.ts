import 'server-only';
import { CounsellingBooking } from '@/db/models/counselling.model';
import { Lead, type LeadDoc } from '@/db/models/lead.model';
import { connectToDatabase } from '@/db/connect';
import { isLoanHistoryPage, LOAN_ENQUIRY_PAGE_SIZE } from '@/lib/owner-loan-pagination';
import { loanWithdrawalRevision, loanWithdrawalTimestamp } from '@/lib/finance/loan-withdrawal-revision';

export type OwnerLoanEnquiryRow = Pick<LeadDoc, '_id' | 'reference' | 'status' | 'createdAt' | 'updatedAt' | 'ownerWithdrawnAt' | 'followUpAt' | 'bookings' | 'convertedAt' | 'predictionSession'> & { hasLinkedBooking?: boolean };

const projection = '_id reference status createdAt updatedAt ownerWithdrawnAt followUpAt bookings convertedAt predictionSession';
const ownerFilter = (ownerId: string) => ({ user: ownerId, source: 'loan_enquiry', isDeleted: { $ne: true } });
const validId = (value: string) => /^[a-f0-9]{24}$/i.test(value);
const exact = (value: unknown) => value === undefined ? { $exists: false } : value === null ? { $type: 10 } : { $eq: value };

/** Exact account ownership, never matching guest email/phone or a reference
 * supplied by a caller. No CRM notes, contacts, score, assigned staff or keys. */
async function readEnquiryRows(ownerId: string, limit: number, offset?: number): Promise<OwnerLoanEnquiryRow[]> {
    if (!validId(ownerId)) throw new Error('Account enquiries are unavailable.');
    await connectToDatabase();
    const query = Lead.find(ownerFilter(ownerId)).select(projection).slice('bookings', 1).sort({ createdAt: -1, _id: -1 });
    if (offset !== undefined) query.skip(offset);
    return query.limit(limit).maxTimeMS(8000).lean<OwnerLoanEnquiryRow[]>().exec();
}

async function withBookingLinks(rows: OwnerLoanEnquiryRow[]): Promise<OwnerLoanEnquiryRow[]> {
    // Some legacy bookings have only the reverse link. One bounded indexed
    // distinct check avoids offering withdrawal for those records as well.
    const candidates = rows.filter(row => loanWithdrawalRevision(row)).map(row => row._id);
    const linked = candidates.length
        ? await CounsellingBooking.distinct('lead', { lead: { $in: candidates } }).maxTimeMS(4000).exec() : [];
    const linkedIds = new Set(linked.map(String));
    return rows.map(row => ({ ...row, hasLinkedBooking: linkedIds.has(String(row._id)) }));
}

export async function listOwnerLoanEnquiries(ownerId: string, limit = 30): Promise<OwnerLoanEnquiryRow[]> {
    const bounded = Number.isFinite(limit) ? Math.max(1, Math.min(50, Math.floor(limit))) : 30;
    return withBookingLinks(await readEnquiryRows(ownerId, bounded));
}

export async function readOwnerLoanEnquiryPage(ownerId: string, page: number): Promise<{ items: OwnerLoanEnquiryRow[]; hasNext: boolean }> {
    if (!isLoanHistoryPage(page)) throw new Error('Invalid enquiry history scope');
    const rows = await readEnquiryRows(ownerId, LOAN_ENQUIRY_PAGE_SIZE + 1, (page - 1) * LOAN_ENQUIRY_PAGE_SIZE);
    // Do not derive or expose the lookahead row's withdrawal state.
    return { items: await withBookingLinks(rows.slice(0, LOAN_ENQUIRY_PAGE_SIZE)), hasNext: rows.length > LOAN_ENQUIRY_PAGE_SIZE };
}

export type LoanWithdrawalOutcome = { withdrawnAt: Date; changed: boolean; priorFollowUp?: Date; priorStatus?: string };

/** The marker and closure are persisted together; no delete, lender action,
 * booking cancellation or global contact setting changes are part of this. */
export async function withdrawOwnedLoanEnquiry(ownerId: string, enquiryId: string, expectedRevision: string): Promise<LoanWithdrawalOutcome | null> {
    if (!validId(ownerId) || !validId(enquiryId) || !/^[a-f0-9]{64}$/.test(expectedRevision)) return null;
    await connectToDatabase();
    const scope = { _id: enquiryId, ...ownerFilter(ownerId) };
    const row = await Lead.findOne(scope).select(projection).slice('bookings', 1).maxTimeMS(4000).lean<OwnerLoanEnquiryRow>().exec();
    if (!row) return null;
    if (loanWithdrawalTimestamp(row.ownerWithdrawnAt)) return { withdrawnAt: row.ownerWithdrawnAt!, changed: false };
    if (loanWithdrawalRevision(row) !== expectedRevision) return null;
    // No current app path attaches a new counselling booking to an existing
    // loan enquiry. Check historical reverse links too; never modify a booking.
    if (await CounsellingBooking.exists({ lead: row._id }).maxTimeMS(4000).exec()) return null;

    const withdrawnAt = new Date();
    const write = await Lead.updateOne({
        ...scope, status: row.status, updatedAt: exact(row.updatedAt), followUpAt: exact(row.followUpAt),
        ownerWithdrawnAt: { $exists: false }, convertedAt: exact(row.convertedAt), predictionSession: exact(row.predictionSession),
        // An empty/missing array must still be empty/missing at the write; a
        // newly linked booking must never be lost or implicitly cancelled.
        bookings: row.bookings === undefined ? { $exists: false } : { $size: 0 },
    }, { $set: { status: 'closed', ownerWithdrawnAt: withdrawnAt }, $unset: { followUpAt: '' } }, { runValidators: true }).exec();
    return write.matchedCount === 1 ? { withdrawnAt, changed: true, priorFollowUp: row.followUpAt, priorStatus: row.status } : null;
}
