import 'server-only';
import { readOwnerAccountExport } from '@/db/repositories/account-export.repository';
import { formatOwnerAccountExport, type AccountExportResult } from '@/lib/account-export-format';

/** The actor is checked by the action. Strict repository reads check current
 * active ownership again and fail rather than claim empty sections on errors. */
export async function buildAccountExport(userId: string): Promise<AccountExportResult> {
    try {
        return formatOwnerAccountExport(await readOwnerAccountExport(userId));
    } catch {
        // Raw database error text may include private export contents.
        throw new Error('Private account export could not be completed.');
    }
}
