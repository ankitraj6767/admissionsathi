import { IntentLink as Link } from '@/components/ui/intent-link';
import { SafeLink } from '@/components/shared/safe-link';
import { GuideFacts, recordedGuideAmount } from '@/components/shared/guide-content';
import { ProgrammeFeeScheduleLink } from '@/components/colleges/programme-fee-schedules';
import { plannerCatalogueHref } from '@/lib/planner-catalogue';
import { safeWebUrl } from '@/lib/url';
import { formatDate } from '@/lib/utils';
import type { CourseCollegeFeeOption } from '@/db/repositories/college.repository';

export const collegeProgrammeAnchor = (id: string) => `programme-${encodeURIComponent(id)}`;

export function safeRecordedProgrammeSource(value?: string | null): string | null {
    const href = safeWebUrl(value);
    if (!href) return null;
    try {
        const parsed = new URL(href);
        return !parsed.username && !parsed.password ? href : null;
    } catch { return null; }
}

export function CourseCollegeOption({ row, showTotalFee = false }: { row: CourseCollegeFeeOption; showTotalFee?: boolean }) {
    const programme = safeRecordedProgrammeSource(row.provenance?.programmeSourceUrl);
    const admissions = safeRecordedProgrammeSource(row.provenance?.admissionsUrl);
    const seats = typeof row.totalSeats === 'number' && Number.isInteger(row.totalSeats) && row.totalSeats >= 0 ? row.totalSeats : undefined;
    const sourceDate = programme || admissions ? formatDate(row.provenance?.retrievedOn) : '—';
    return (
        <article className="min-w-0 rounded-2xl border border-line bg-white p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-navy-700">Linked institution programme</p>
            <h3 className="mt-1 break-words text-base font-extrabold text-navy-900">{row.courseName?.trim() || 'Exact programme title not recorded'}</h3>
            <Link href={`/colleges/${row.collegeSlug}`} className="mt-1 inline-flex min-h-10 items-center break-words text-sm font-semibold text-navy-700 hover:underline">{row.collegeName}<span className="sr-only"> — college profile and save options</span></Link>
            <p className="text-xs text-ink-soft">{row.durationLabel || 'Duration not recorded'} · {row.studyMode || 'Mode not recorded'} · {seats === undefined ? 'Seats not recorded' : seats + ' seats recorded'}</p>
            <GuideFacts className="mt-3" items={[
                { label: 'Recorded annual fee', value: recordedGuideAmount(row.annualFee, 'INR') },
                ...(showTotalFee ? [{ label: 'Recorded total fee', value: recordedGuideAmount(row.totalFee, 'INR') }] : []),
                { label: 'Admission status (recorded)', value: row.admissionOpen === true ? 'Reported open' : row.admissionOpen === false ? 'Reported closed' : 'Check current admissions' },
            ]} />
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">Amounts and status are catalogue records, not a current fee quote or application guarantee.</p>
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                <ProgrammeFeeScheduleLink collegeSlug={row.collegeSlug} id={String(row._id)} count={row.feeScheduleCount ?? 0} />
                <Link href={`/colleges/${row.collegeSlug}/fees`} className="inline-flex min-h-11 items-center font-bold text-navy-700 underline underline-offset-2">College fee sources →</Link>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
                <SafeLink href={programme} className="min-h-11 rounded-xl border border-line px-3 text-xs font-bold text-navy-700" fallback={<span className="py-2 text-xs text-ink-soft">Programme source not recorded</span>}>Recorded programme source</SafeLink>
                <SafeLink href={admissions} className="min-h-11 rounded-xl border border-line px-3 text-xs font-bold text-navy-700" fallback={<span className="py-2 text-xs text-ink-soft">Admissions source not recorded</span>}>Recorded admissions source</SafeLink>
            </div>
            {sourceDate !== '—' && <p className="mt-1 text-xs text-ink-soft">Source reviewed {sourceDate}</p>}
            <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                <Link href={`/colleges/${row.collegeSlug}/courses#${collegeProgrammeAnchor(String(row._id))}`} className="inline-flex min-h-11 items-center rounded-xl bg-navy px-3 text-xs font-bold text-white">View programme record →</Link>
                <Link href={plannerCatalogueHref(row.collegeSlug)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-xs font-bold text-navy-700">Review in planner</Link>
                <Link href={`/compare-colleges?colleges=${encodeURIComponent(row.collegeSlug)}`} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-xs font-bold text-navy-700">Compare college</Link>
            </div>
        </article>
    );
}
