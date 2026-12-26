import 'server-only';
import { listOwnerLoanEnquiries, readOwnerLoanEnquiryPage, withdrawOwnedLoanEnquiry, type OwnerLoanEnquiryRow } from '@/db/repositories/loan-enquiry.repository';
import { loanWithdrawalRevision, loanWithdrawalTimestamp } from '@/lib/finance/loan-withdrawal-revision';
import { cancelQueuedLeadFollowUpReminders } from '@/db/repositories/lead-follow-up-reminder.repository';
import { addLeadActivity } from '@/db/repositories/lead.repository';
import { logger } from '@/lib/logger';
import { Types } from 'mongoose';
import { loanEnquiryStage, safeLoanEnquiryReference } from '@/lib/finance/loan-enquiry-status';

const date = (value: unknown) => value instanceof Date && Number.isFinite(value.getTime()) ? value.toISOString() : null;

function ownerEnquiryView(row: OwnerLoanEnquiryRow) {
    return {
        id: String(row._id),
        reference: safeLoanEnquiryReference(row.reference),
        stage: row.ownerWithdrawnAt !== undefined && !loanWithdrawalTimestamp(row.ownerWithdrawnAt)
            ? { label: 'Withdrawal state unconfirmed', detail: 'This internal request cannot be modified here. Check support with your reference if needed.' }
            : loanEnquiryStage(row.status, Boolean(loanWithdrawalTimestamp(row.ownerWithdrawnAt))),
        withdrawnAt: loanWithdrawalTimestamp(row.ownerWithdrawnAt),
        withdrawalRevision: loanWithdrawalRevision(row),
        withdrawalRequiresSupport: row.ownerWithdrawnAt === undefined
            && ['new', 'contacted', 'qualified', 'follow_up', 'session_scheduled', 'session_completed'].includes(row.status)
            && !loanWithdrawalRevision(row) ? true : undefined,
        createdAt: date(row.createdAt),
        updatedAt: date(row.updatedAt),
    };
}

export async function getOwnerLoanEnquiryHistory(ownerId: string, limit = 30) {
    return (await listOwnerLoanEnquiries(ownerId, limit)).map(ownerEnquiryView);
}

export async function getOwnerLoanEnquiryPage(ownerId: string, page: number) {
    const result = await readOwnerLoanEnquiryPage(ownerId, page);
    return { items: result.items.map(ownerEnquiryView), hasNext: result.hasNext };
}

export async function withdrawOwnerLoanEnquiry(ownerId: string, enquiryId: string, expectedRevision: string) {
    const result = await withdrawOwnedLoanEnquiry(ownerId, enquiryId, expectedRevision);
    if (!result) return null;
    if (result.changed) {
        // Preserve the durable marker even if ancillary historical timeline
        // or cancellation fails. No new notification is generated.
        if (result.priorFollowUp) {
            await cancelQueuedLeadFollowUpReminders(enquiryId, result.priorFollowUp).catch(() => logger.warn('loan.withdraw_followup_cancel_failed'));
        }
        await addLeadActivity({
            lead: new Types.ObjectId(enquiryId), actor: new Types.ObjectId(ownerId), type: 'status_change',
            title: 'Loan guidance enquiry withdrawn by account owner', fromValue: result.priorStatus,
            toValue: 'closed', isInternal: true,
        }).catch(() => logger.warn('loan.withdraw_timeline_failed'));
    }
    return { withdrawnAt: result.withdrawnAt.toISOString() };
}
