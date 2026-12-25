import { IntentLink as Link } from '@/components/ui/intent-link';
import { Badge } from '@/components/ui/primitives';
import { AICTE_2026_NSP, verifiedAicteDemoScholarship } from '@/config/aicte-scholarships-2026';
import { listedScholarshipAmount, recordedScholarshipDate, scholarshipSource } from '@/lib/scholarship-presentation';
import type { ScholarshipDoc } from '@/db/models/finance.model';

/** A public catalogue record, never a promise of award or open applications. */
export function ScholarshipCard({scholarship,headingLevel=2}:{scholarship:ScholarshipDoc;headingLevel?:2|3}) {
    const Heading = headingLevel === 3 ? 'h3' : 'h2';
    const sourceOnly = verifiedAicteDemoScholarship(scholarship);
    const source = scholarshipSource(scholarship);
    return <article className="flex h-full min-w-0 flex-col break-words rounded-panel border border-line bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-start gap-2">
            <Badge tone={scholarship.providerType==='Government'?'navy':'purple'}>{sourceOnly ? 'Official reference' : scholarship.providerType}</Badge>
            {sourceOnly ? <Badge tone="neutral">AY {AICTE_2026_NSP.year}</Badge> : null}
        </div>
        <Heading className="mt-3 text-base font-extrabold leading-snug text-ink">
            <Link href={`/scholarships/${scholarship.slug}`} className="inline-flex min-h-11 items-center hover:underline">{sourceOnly?.title ?? scholarship.name}</Link>
        </Heading>
        <p className="text-sm text-ink-soft">{sourceOnly ? 'AICTE' : scholarship.provider}</p>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-soft">{sourceOnly?.description ?? scholarship.description}</p>
        <dl className="my-3 grid grid-cols-1 gap-2 rounded-xl bg-muted/50 p-3 text-sm sm:grid-cols-2">
            <div className="min-w-0"><dt className="text-xs text-ink-soft">Listed benefit (not awarded)</dt><dd className="mt-1 font-bold text-ink">{sourceOnly?.benefit ?? listedScholarshipAmount(scholarship)}</dd></div>
            <div className="min-w-0"><dt className="text-xs text-ink-soft">Listed student deadline</dt><dd className="mt-1 font-bold text-ink">{sourceOnly ? AICTE_2026_NSP.studentDeadline : recordedScholarshipDate(scholarship.applicationDeadline)}</dd></div>
            <div className="min-w-0"><dt className="text-xs text-ink-soft">Benefit type</dt><dd className="mt-1 font-semibold text-ink">{sourceOnly ? 'Programme guidelines' : scholarship.benefitType}</dd></div>
            <div className="min-w-0"><dt className="text-xs text-ink-soft">Listed study levels</dt><dd className="mt-1 font-semibold text-ink">{sourceOnly ? 'Technical Degree / Diploma' : scholarship.targetLevels?.join(', ') || 'Not recorded'}</dd></div>
        </dl>
        <div className="mt-auto border-t border-line pt-2">
            {sourceOnly ? <a href={AICTE_2026_NSP.calendarUrl} className="inline-flex min-h-11 items-center text-sm font-bold text-navy-800 underline">Official NSP calendar</a>
                : source.evidenceUrl ? <a href={source.evidenceUrl} className="inline-flex min-h-11 items-center text-sm font-bold text-navy-800 underline">Recorded source</a>
                : <span className="text-xs text-ink-soft">Source link not recorded.</span>}
            {!sourceOnly && source.checkedOn ? <p className="text-xs text-ink-soft">Source checked {source.checkedOn}</p> : null}
            <p className="mt-1 text-xs leading-relaxed text-ink-soft">Check eligibility, current terms and application availability with the provider.</p>
        </div>
    </article>;
}
