import { IntentLink as Link } from '@/components/ui/intent-link';
import { SafeLink } from '@/components/shared/safe-link';
import { SectionCard } from '@/components/shared/content-blocks';
import { safeRecordedProgrammeSource, safeProgrammeReviewedDay } from '@/lib/programme-source-policy';
import type { CourseCollegeFeeOption } from '@/db/repositories/college.repository';

export function CourseProgrammeSourceExamples({ rows, courseSlug, kind }: {
    rows: readonly CourseCollegeFeeOption[];
    courseSlug: string;
    kind: 'admission' | 'syllabus';
}) {
    const syllabus = kind === 'syllabus';
    const title = syllabus ? 'Institution programme & curriculum references' : 'Institution programme & admissions references';
    // These are the bounded recorded examples, not a complete or current intake list.
    // Show explicit reviewed source links first without altering which records were fetched.
    const available = rows.map(row => ({
        row,
        source: safeRecordedProgrammeSource(row.provenance?.programmeSourceUrl,row.provenance?.sourceId),
        admissions: safeRecordedProgrammeSource(row.provenance?.admissionsUrl,row.provenance?.sourceId,'admissions'),
    })).sort((a, b) =>
        Number(Boolean(syllabus ? b.row.curriculumReference : b.admissions))
        - Number(Boolean(syllabus ? a.row.curriculumReference : a.admissions)),
    );
    const admissionsSourceCount = available.filter(example => example.admissions).length;
    return <SectionCard id={syllabus ? undefined : 'course-institution-admission-sources'} title={title} icon={syllabus ? 'BookOpenCheck' : 'FileText'} description="Up to ten linked public institution programme examples. Confirm the exact programme, campus and applicable academic cycle.">
        {!syllabus ? <div className="mb-4 rounded-xl border border-navy-100 bg-navy-50/60 p-4">
            <p className="text-sm font-extrabold text-navy-900">{available.length
                ? `Recorded admissions source links: ${admissionsSourceCount} of ${available.length} linked examples shown`
                : 'No linked examples in this view'}</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">These are bounded catalogue examples, not a list of currently open applications or every institution offering this course. Check the actual programme, issuer and academic cycle before applying.</p>
            <Link href="#course-eligibility" className="mt-2 inline-flex min-h-11 max-w-full items-center break-words text-sm font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Jump to general eligibility and admission guidance ↓</Link>
        </div> : null}
        {available.length ? <ul className="grid gap-3 md:grid-cols-2">
            {available.map(({ row, source, admissions }) => {
                const reference = syllabus ? row.curriculumReference : undefined;
                const reviewedOn = admissions ? safeProgrammeReviewedDay(row.provenance?.retrievedOn) : undefined;
                return <li key={String(row._id)} className="min-w-0 rounded-2xl border border-line bg-white p-4">
                    <h3 className="break-words font-bold text-ink">{row.courseName?.trim() || 'Exact programme title not recorded'}</h3>
                    <Link href={`/colleges/${row.collegeSlug}`} className="mt-1 inline-flex min-h-11 items-center break-words text-sm font-semibold text-navy-700 underline underline-offset-2">{row.collegeName}</Link>
                    {reference ? <div className="rounded-xl bg-navy-50 p-3">
                        <p className="text-xs font-bold text-navy-700">Reviewed official {reference.sourceKind.toLowerCase()}</p>
                        <p className="mt-1 text-xs font-semibold text-ink">Scope: {reference.cycleLabel || 'Applicable academic year not stated'}</p>
                        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{reference.reviewNote}</p>
                        <SafeLink href={reference.sourceUrl} className="mt-2 min-h-11 font-semibold text-navy-700 underline">Open official curriculum source</SafeLink>
                        <p className="text-xs text-ink-soft">Reviewed <time dateTime={reference.reviewedOn}>{reference.reviewedOn}</time>. Confirm the version applicable to your batch.</p>
                    </div> : syllabus ? <p className="rounded-xl bg-muted/40 p-3 text-sm text-ink-soft">No exact reviewed curriculum reference attached to this example. A general programme source is not a syllabus.</p> : <div className="rounded-xl bg-muted/40 p-3">
                        <p className="text-xs font-semibold text-ink-soft">Recorded admissions flag (not live)</p>
                        <p className="mt-1 text-sm font-semibold text-ink">{row.admissionOpen === true ? 'Reported open — recheck' : row.admissionOpen === false ? 'Reported closed — recheck' : 'Not recorded'}</p>
                        <SafeLink href={admissions} className="mt-2 min-h-11 font-semibold text-navy-700 underline" fallback={<p className="mt-2 text-xs text-ink-soft">Programme admissions source not recorded.</p>}>Recorded admissions source</SafeLink>
                        {reviewedOn ? <p className="mt-1 text-xs leading-relaxed text-ink-soft">Recorded source review date: <time dateTime={reviewedOn}>{reviewedOn}</time>. This is not an application deadline.</p> : null}
                    </div>}
                    <div className="mt-3 flex flex-wrap gap-2">
                        <SafeLink href={source} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold text-navy-700" fallback={<p className="text-xs text-ink-soft">Programme source not recorded.</p>}>Recorded programme source</SafeLink>
                        {/* The institution list is separately bounded. Its section anchor
                            always exists, but this particular row may not be in that list. */}
                        <Link href={`/colleges/${row.collegeSlug}/courses#programme-records`}
                            className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold text-navy-700">College programme records →</Link>
                        {!syllabus ? <Link href={`/colleges/${row.collegeSlug}/admissions`} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold text-navy-700">College admission guide →</Link> : null}
                    </div>
                </li>;
            })}
        </ul> : <p className="rounded-xl bg-muted/40 p-3 text-sm text-ink-soft">No linked programme examples are available in this view. Other institution programmes may exist; consult the institution directly.</p>}
        <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/colleges/course/${courseSlug}`} className="inline-flex min-h-11 items-center rounded-xl bg-navy px-3 text-sm font-bold text-white">Browse linked colleges →</Link>
            <Link href="/admission-planner" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold text-navy-700">{syllabus ? 'Plan my programme research →' : 'Plan my application →'}</Link>
        </div>
    </SectionCard>;
}
