import { IntentLink as Link } from '@/components/ui/intent-link';
import { SafeLink } from '@/components/shared/safe-link';
import { SectionCard } from '@/components/shared/content-blocks';
import { exactDuHistoricalProgrammeCoverage, type HistoricalCourseIdentity } from '@/lib/du-cuet-programme-crosswalk';

const action = 'inline-flex min-h-11 max-w-full items-center rounded-xl border border-line px-3 py-2 text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';

export function DuHistoricalProgrammeCoverage({ course }: { course: HistoricalCourseIdentity }) {
    const references = exactDuHistoricalProgrammeCoverage(course);
    if (!references.length) return null;
    return <SectionCard id="du-historical-programme-coverage" title="Exact DU historical allocation evidence" icon="BookOpenCheck" description="Official 2026–27 Round I reference for the reviewed course identity, not an active college-course relationship or future prediction.">
        <ul className="grid min-w-0 gap-3">
            {references.map(reference => <li key={reference.sourceSerial} className="min-w-0 rounded-xl border border-navy-100 bg-navy-50/60 p-4">
                <p className="text-xs font-bold text-navy-700">University of Delhi · 2026–27 · Round I</p>
                <h3 className="mt-1 break-words font-extrabold text-navy-900">{reference.institutionName} — {reference.programmeName}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">Literal issuer labels: <strong className="break-words text-ink">{reference.issuerCollegeLabel}</strong> · <strong className="break-words text-ink">{reference.issuerProgrammeLabel}</strong>. Minimum allocation scores reflect that historical programme-specific merit and category, not a national rank.</p>
                <p className="mt-2 text-xs leading-relaxed text-ink-soft">Source row {reference.sourceSerial}, PDF page {reference.sourcePage}. The programme evidence was reviewed <time dateTime={reference.programmeReviewedOn}>{reference.programmeReviewedOn}</time>. Check the institution and admission cycle independently.</p>
                <div className="mt-3 flex min-w-0 flex-wrap gap-2">
                    <Link href={reference.explorerHref} className="inline-flex min-h-11 max-w-full items-center rounded-xl bg-navy px-3 py-2 text-sm font-bold text-white hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Explore exact historical scores →</Link>
                    <SafeLink href={reference.historicalSourceUrl} className={action}>Official allocation source</SafeLink>
                    <SafeLink href={reference.programmeSourceUrl} className={action}>Reviewed programme source</SafeLink>
                    <SafeLink href={reference.routeSourceUrl} className={action}>DU 2026 CUET / CSAS policy</SafeLink>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-ink-soft">The explorer initially shows UR; choose your applicable issuer category and score basis. CUET-UG 2026 was the initial CSAS admission route; later admission notices and future cycles may differ.</p>
            </li>)}
        </ul>
        <p className="mt-3 text-xs leading-relaxed text-ink-soft">This is a source-only cross-reference. It does not establish a published college link, current seat availability, fees, study mode, or eligibility.</p>
    </SectionCard>;
}
