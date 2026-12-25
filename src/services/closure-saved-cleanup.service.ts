import 'server-only';
import {
    closureSavedItemsRemain, currentClosureCleanup, finishClosureSavedCleanup, listClosureSavedBatch,
    listPendingClosureCleanup, type ClosureCleanupTicket,
} from '@/db/repositories/closure-saved-cleanup.repository';
import { removeSavedItem } from '@/services/saved.service';
import { logger } from '@/lib/logger';

type CleanupStatus = 'completed' | 'pending' | 'skipped' | 'failed';

/** One bounded batch, idempotent exact-owner deletes. Counter changes occur
 * only on confirmed actual row removal via the existing saved-item service.
 * No unrelated histories, bookings, leads, newsletter or messages are touched. */
export async function cleanupClosureSavedItems(ticket: ClosureCleanupTicket): Promise<CleanupStatus> {
    if (!/^[a-f0-9]{24}$/i.test(ticket.ownerId) || !(ticket.closedAt instanceof Date) || !Number.isFinite(ticket.closedAt.getTime())) return 'skipped';
    try {
        if (!await currentClosureCleanup(ticket)) return 'skipped';
        const ids = await listClosureSavedBatch(ticket);
        for (let i = 0; i < ids.length; i += 8) {
            await Promise.all(ids.slice(i, i + 8).map(id => removeSavedItem(ticket.ownerId, id)));
        }
        if (await closureSavedItemsRemain(ticket)) return 'pending';
        // The strict owner-only existence read must succeed before clearing.
        if (!await finishClosureSavedCleanup(ticket)) return 'skipped';
        return 'completed';
    } catch {
        // Keep the durable marker; the next authenticated cron can retry.
        logger.warn('account.saved_closure_cleanup_pending');
        return 'failed';
    }
}

/** Independently bounded retry only for newly marked explicit closures.
 * Report counts, never user IDs or private rows. */
export async function retryPendingClosureSavedCleanup() {
    const counts = { processed: 0, completed: 0, pending: 0, skipped: 0, failed: 0 };
    try {
        const tickets = await listPendingClosureCleanup();
        const results = await Promise.all(tickets.map(cleanupClosureSavedItems));
        counts.processed = results.length;
        for (const result of results) counts[result]++;
    } catch {
        logger.warn('account.saved_closure_cleanup_scan_failed');
        counts.failed++;
    }
    return counts;
}
