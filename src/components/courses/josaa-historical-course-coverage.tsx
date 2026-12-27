import { IntentLink as Link } from '@/components/ui/intent-link';
import { SafeLink } from '@/components/shared/safe-link';
import { SectionCard } from '@/components/shared/content-blocks';
import { exactJosaaHistoricalCourseCoverage, type JosaaCourseIdentity } from '@/lib/josaa-course-crosswalk';

const scopeNames: Record<string, string> = { NIT: 'National Institutes of Technology', IIIT: 'Indian Institutes of Information Technology', GFTI: 'Government Funded Technical Institutions' };
const fmt = (value: number) => value.toLocaleString('en-IN');
const focusable = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';

export function JosaaHistoricalCourseCoverage({ course }: { course: JosaaCourseIdentity }) {
    const coverage = exactJosaaHistoricalCourseCoverage(course);
    if (!coverage) return null;
    return <SectionCard id="josaa-historical-course-coverage" title="Exact JoSAA historical engineering ranks" icon="BookOpenCheck" description="Selected 2026–27 Round 5 rank pairs for this reviewed qualification title. Separate institute types, not a current college-course relationship or prediction.">
        <p className="break-words text-sm leading-relaxed text-ink-soft">Literal JoSAA programme: <strong className="text-ink">{coverage.issuerProgrammeLabel}</strong>. Choose the matching institute type to explore historical source rows.</p>
        <ul className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2">
            {coverage.scopes.map(scope => <li key={scope.scope} className="flex min-w-0 flex-col rounded-xl border border-navy-100 bg-navy-50/60 p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-navy-700">{scope.scope} · Round 5</p>
                <h3 className="mt-1 break-words text-sm font-extrabold text-navy-900">{scopeNames[scope.scope]}</h3>
                <p className="mt-2 text-sm font-bold text-ink">{fmt(scope.rankPairs)} published rank pairs · {fmt(scope.institutionLabels)} institute/campus {scope.institutionLabels === 1 ? 'label' : 'labels'}</p>
                <p className="mt-1 text-xs text-ink-soft">Source reviewed {Array.from(new Set(scope.sources.map(source => source.reviewedOn))).join(', ')}.</p>
                <details className="mt-3 min-w-0 rounded-xl border border-line bg-white p-2">
                    <summary className={`min-h-11 cursor-pointer py-2 text-xs font-bold text-navy-700 ${focusable}`}>Source quota and seat labels</summary>
                    <dl className="space-y-2 break-words text-xs leading-relaxed text-ink-soft">
                        <div><dt className="font-bold text-ink">Quota codes</dt><dd>{scope.quotaCodes.join(', ')}</dd></div>
                        <div><dt className="font-bold text-ink">Seat types</dt><dd>{scope.seatTypes.join(', ')}</dd></div>
                        <div><dt className="font-bold text-ink">Gender pools</dt><dd>{scope.genderPools.join(' · ')}</dd></div>
                        <div><dt className="font-bold text-ink">Rank-list labels</dt><dd>{scope.rankLists.join(' · ')}</dd></div>
                    </dl>
                    <p className="mt-2 text-xs text-ink-soft">Labels appear in these historical rows individually; not every combination exists.</p>
                </details>
                <Link href={scope.href} className={`mt-3 inline-flex min-h-11 max-w-full items-center rounded-xl bg-navy px-3 py-2 text-sm font-bold text-white hover:bg-navy-800 ${focusable}`}>Explore exact {scope.scope} rank rows →</Link>
            </li>)}
        </ul>
        <p className="mt-3 text-xs leading-relaxed text-ink-soft">The explorer preselects only the programme and institute type, not your institute, quota, category, gender pool or rank. Choose and confirm the exact applicable scope and rank list yourself. Historical figures do not establish current seats, fees, a published college-course link or admission eligibility. Use the official archive to check the 2026–27 Round 5 table; the direct table may display a later cycle.</p>
        <div className="mt-2 flex min-w-0 flex-wrap gap-2">
            <SafeLink href={coverage.sourcePortal} className={`min-h-11 rounded-xl border border-line px-3 text-sm font-bold text-navy-700 ${focusable}`}>Official JoSAA rank archive</SafeLink>
            <SafeLink href={coverage.sourceTable} className={`min-h-11 rounded-xl border border-line px-3 text-sm font-bold text-navy-700 ${focusable}`}>Official opening/closing rank table</SafeLink>
        </div>
    </SectionCard>;
}
