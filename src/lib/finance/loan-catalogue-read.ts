import 'server-only';
import { withHealthyReads, UncacheableRead } from '@/lib/db-read-context';
import { isDemoLoanProvider } from '@/lib/finance/catalogue-trust';

/** Reuse the guarded service's health signal without issuing a second DB query.
 * A swallowed read failure is not evidence that the published catalogue is empty.
 */
export async function readLoanCatalogue<T extends Parameters<typeof isDemoLoanProvider>[0]>(
    load: () => Promise<T[]>,
): Promise<{ providers: T[]; available: boolean }> {
    const filtered = async () => (await load()).filter(provider => !isDemoLoanProvider(provider));
    try {
        return { providers: await withHealthyReads(filtered), available: true };
    } catch (error) {
        if (!(error instanceof UncacheableRead)) throw error;
        // The underlying cache rejects failed fills and retains previous healthy
        // values. Do not suppress actual records if a partial read returned any.
        return { providers: error.getFallback() as T[], available: false };
    }
}

/** Distinguish a failed detail lookup, partial detail, and healthy missing row. */
export async function readLoanDetail<T>(load:()=>Promise<T|null>):Promise<{detail:T|null;available:boolean}> {
    try { return {detail:await withHealthyReads(load),available:true}; }
    catch(error) {
        if (!(error instanceof UncacheableRead)) throw error;
        return {detail:error.getFallback() as T|null,available:false};
    }
}
