import 'server-only';
import { createHash } from 'node:crypto';

export const WITHDRAWABLE_LOAN_STAGES = ['new', 'contacted', 'qualified', 'follow_up'] as const;
type WithdrawalRecord = {
    _id: unknown;
    status: string;
    ownerWithdrawnAt?: Date;
    updatedAt?: Date;
    followUpAt?: Date | null;
    bookings?: unknown[];
    hasLinkedBooking?: boolean;
    convertedAt?: Date | null;
    predictionSession?: unknown;
};
const validDate = (value: unknown): value is Date => value instanceof Date && Number.isFinite(value.getTime());

/** The user's own non-session guidance request only. Never imply a linked
 * counselling appointment or lender application can be closed by this action. */
export function loanWithdrawalRevision(row: WithdrawalRecord): string | undefined {
    const id = String(row._id);
    if (!/^[a-f0-9]{24}$/i.test(id) || !WITHDRAWABLE_LOAN_STAGES.some(stage => stage === row.status)
        || row.ownerWithdrawnAt !== undefined || !validDate(row.updatedAt)
        || (row.followUpAt != null && !validDate(row.followUpAt))
        || (row.bookings !== undefined && (!Array.isArray(row.bookings) || row.bookings.length !== 0))
        || row.hasLinkedBooking === true || row.convertedAt != null || row.predictionSession != null) return undefined;
    return createHash('sha256').update(JSON.stringify([
        id, row.status, row.updatedAt.toISOString(),
        row.followUpAt === undefined ? ['absent'] : row.followUpAt === null ? ['null'] : row.followUpAt.toISOString(),
    ])).digest('hex');
}

export function loanWithdrawalTimestamp(value: unknown): string | undefined {
    return validDate(value) ? value.toISOString() : undefined;
}
