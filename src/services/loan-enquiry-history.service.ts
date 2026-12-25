import 'server-only';
import { listOwnerLoanEnquiries } from '@/db/repositories/loan-enquiry.repository';
import { loanEnquiryStage, safeLoanEnquiryReference } from '@/lib/finance/loan-enquiry-status';

const date = (value: unknown) => value instanceof Date && Number.isFinite(value.getTime()) ? value.toISOString() : null;

export async function getOwnerLoanEnquiryHistory(ownerId: string, limit = 30) {
    const rows = await listOwnerLoanEnquiries(ownerId, limit);
    return rows.map(row => ({
        id: String(row._id),
        reference: safeLoanEnquiryReference(row.reference),
        stage: loanEnquiryStage(row.status),
        createdAt: date(row.createdAt),
        updatedAt: date(row.updatedAt),
    }));
}
