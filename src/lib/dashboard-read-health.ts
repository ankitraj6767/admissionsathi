import 'server-only';
import { withHealthyReads } from '@/lib/db-read-context';
import { logger } from '@/lib/logger';

/** Independent account sections can fail independently. A null result is
 * unavailable, not a healthy empty array/object or zero count. Never expose a
 * partial fallback, exception text, or private account activity to telemetry. */
export async function readDashboardSection<T>(read: () => Promise<T>): Promise<T | null> {
    try {
        return await withHealthyReads(read);
    } catch {
        logger.warn('dashboard.section_read_failed');
        return null;
    }
}
