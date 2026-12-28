import {IntentLink as Link} from '@/components/ui/intent-link';
import {BHU_CUET_ARCHIVE_PATH,BHU_CUET_ARCHIVE_SCOPE_COUNT} from '@/config/bhu-cuet-source-archive';

/** Return to the exact round selector; never transfer another round's filters. */
export function BhuSourceArchiveLink(){
    return <Link href={BHU_CUET_ARCHIVE_PATH} className="mt-3 inline-flex min-h-11 max-w-full items-center rounded-xl border border-navy-200 bg-navy-50 px-3 py-2 text-sm font-bold text-navy-700 focus-visible:outline-2 focus-visible:outline-navy-600">Browse all {BHU_CUET_ARCHIVE_SCOPE_COUNT} separate BHU 2026 source rounds →</Link>;
}
