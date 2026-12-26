import { IntentLink as Link } from '@/components/ui/intent-link';
import { SafeLink } from '@/components/shared/safe-link';
import { SectionCard } from '@/components/shared/content-blocks';
import { EXAM_RESOURCE_AVAILABILITY, EXAM_RESOURCE_KINDS, examResourceYearLabel, type ExamResource } from '@/config/official-exam-resources';
import { officialExamResourceHref } from '@/lib/official-exam-resource-links';
import { examPreparationSources, type ExamPreparationSection } from '@/lib/exam-preparation-sources';

function SourceCards({ rows }: { rows: readonly ExamResource[] }) {
    return <ul className="grid gap-3 md:grid-cols-2">
        {rows.map(row => <li key={row.id} className="flex min-w-0 flex-col rounded-2xl border border-line bg-white p-4 sm:p-5">
            <p className="flex flex-wrap gap-2 text-xs font-semibold text-navy-700">
                <span className="rounded-pill bg-navy-50 px-2.5 py-1">{EXAM_RESOURCE_KINDS[row.kind]}</span>
                <span className="rounded-pill border border-line px-2.5 py-1 text-ink-soft">{examResourceYearLabel(row)}</span>
            </p>
            <h4 className="mt-3 break-words font-extrabold text-ink">{row.title}</h4>
            <p className="mt-1 text-xs font-semibold text-ink-soft">{row.issuer}</p>
            <p className="mt-2 text-sm font-semibold leading-relaxed text-ink">{row.scope}</p>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{row.detail}</p>
            <div className="mt-auto pt-3">
                <p className={`rounded-xl border px-3 py-2 text-xs font-semibold ${row.availability === 'pending' ? 'border-orange-200 bg-orange-50 text-ink' : 'border-line bg-muted/30 text-ink-soft'}`}>{EXAM_RESOURCE_AVAILABILITY[row.availability]}</p>
                <SafeLink href={row.url} className="mt-3 min-h-11 rounded-xl border border-line px-3 py-2 text-sm font-bold text-navy-700 hover:bg-navy-50">{row.availability === 'pending' ? 'Check issuer for publication' : 'Open official source'}<span className="sr-only"> — {row.title}</span></SafeLink>
                <p className="mt-2 text-xs text-ink-soft">Reviewed <time dateTime={row.checkedOn}>{row.checkedOn}</time>. Availability may change.</p>
            </div>
        </li>)}
    </ul>;
}

export function ExamPreparationSources({ slug, examYear, section, officialPortal }: {
    slug: string; examYear?: number; section: ExamPreparationSection; officialPortal: string | null;
}) {
    const { cycle, earlier, other } = examPreparationSources(slug, examYear, section);
    const currentLabel = typeof examYear === 'number' && Number.isInteger(examYear) && examYear >= 1900 && examYear <= 2100 ? String(examYear) : null;
    return <SectionCard id="official-preparation-sources" title="Official preparation sources" icon="BookOpenCheck"
        description="Read the issuer's own materials for the exact paper, track and cycle; no copied test content or question predictions.">
        <div className="space-y-4">
            {cycle.length ? <div className="space-y-2">
                <h3 className="text-sm font-extrabold text-ink">References for the {currentLabel} cycle</h3>
                <SourceCards rows={cycle}/>
            </div> : currentLabel ? <p className="rounded-xl bg-muted/40 p-3 text-sm leading-relaxed text-ink-soft">No {currentLabel}-cycle resource for this section has been identified in our reviewed directory. This does not mean the issuer has not published one.</p> : <p className="rounded-xl bg-muted/40 p-3 text-sm text-ink-soft">The catalogue exam cycle is not recorded. Check the cycle stated by each individual issuer source.</p>}
            {earlier.length > 0 && <div className="space-y-2">
                <h3 className="text-sm font-extrabold text-ink">Earlier-cycle references</h3>
                <p className="text-sm text-ink-soft">Useful for research or practice only. Earlier questions, syllabi and formats are not confirmed requirements for the selected cycle.</p>
                <SourceCards rows={earlier}/>
            </div>}
            {other.length > 0 && <SourceCards rows={other}/>}
            <div className="flex flex-wrap gap-2">
                <SafeLink href={officialPortal} className="min-h-11 rounded-xl bg-navy px-3 py-2 text-sm font-bold text-white hover:bg-navy-800" fallback={<p className="text-xs text-ink-soft">Official exam portal not recorded.</p>}>Check conducting body updates</SafeLink>
                <Link href={officialExamResourceHref({exam:slug,kind:section})} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-sm font-semibold text-navy-700">Browse related reviewed exam resources →</Link>
                {section==='papers'&&[...cycle,...earlier,...other].some(row=>row.kind==='mock')&&<Link href={officialExamResourceHref({exam:slug,kind:'mock'})} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-sm font-semibold text-navy-700">Browse reviewed mock references →</Link>}
                <Link href="/admission-planner" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-sm font-semibold text-navy-700">Plan my preparation →</Link>
            </div>
        </div>
    </SectionCard>;
}
