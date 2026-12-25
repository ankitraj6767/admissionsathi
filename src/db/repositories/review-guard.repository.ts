import 'server-only';
import { randomUUID } from 'node:crypto';
import { connectToDatabase } from '@/db/connect';
import { ReviewSubmissionGuard } from '@/db/models/review-submission-guard.model';
import { REVIEW_WRITE_LEASE_MS } from '@/lib/review-guard-key';

export interface ReviewGuardLease { keys: string[]; leaseId: string }

/** A unique _id upsert with time predicate is one atomic lease acquisition.
 * Expired rows are reclaimable even before TTL housekeeping. Acquire identities
 * in fixed order and release only our own partial lease on a conflict. */
export async function acquireReviewGuard(keys: readonly string[], now = new Date(), durationMs = REVIEW_WRITE_LEASE_MS): Promise<ReviewGuardLease | null> {
    await connectToDatabase();
    const unique = [...new Set(keys)].sort();
    const lease: ReviewGuardLease = { keys: [], leaseId: randomUUID() };
    const expiresAt = new Date(now.getTime() + durationMs);
    try {
        for (const key of unique) {
            try {
                const result = await ReviewSubmissionGuard.updateOne(
                    { _id: key, expiresAt: { $lte: now } },
                    { $set: { leaseId: lease.leaseId, expiresAt } },
                    { upsert: true },
                ).exec();
                if (result.matchedCount !== 1 && result.upsertedCount !== 1) {
                    await releaseReviewGuard(lease);
                    return null;
                }
                lease.keys.push(key);
            } catch (error) {
                if ((error as { code?: number })?.code !== 11000) throw error;
                await releaseReviewGuard(lease);
                return null;
            }
        }
        return lease;
    } catch (error) {
        // Only keys we know we acquired are cleared; an uncertain key expires
        // naturally, keeping the guard fail-closed.
        await releaseReviewGuard(lease);
        throw error;
    }
}

export async function extendReviewGuard(lease: ReviewGuardLease, expiresAt: Date): Promise<void> {
    if (!lease.keys.length) return;
    await connectToDatabase();
    await ReviewSubmissionGuard.updateMany({ _id: { $in: lease.keys }, leaseId: lease.leaseId }, { $set: { expiresAt } }).exec();
}

export async function releaseReviewGuard(lease: ReviewGuardLease): Promise<void> {
    if (!lease.keys.length) return;
    await connectToDatabase();
    await ReviewSubmissionGuard.deleteMany({ _id: { $in: lease.keys }, leaseId: lease.leaseId }).exec();
}
