import { SectionCard } from '@/components/shared/content-blocks';
import { matchUniversityHyderabadProgrammeReview, matchUniversityHyderabadRegistryProgrammeReview, universityHyderabadProgrammeSources, UNIVERSITY_HYDERABAD_REGISTRY_PROGRAMME_SECTION } from '@/lib/university-hyderabad-programme-review';

type College = Parameters<typeof matchUniversityHyderabadProgrammeReview>[0];
const labels: Record<string, string> = {
    prospectus: '2026–27 official prospectus', 'mca-notice': 'MCA admission notice', 'mba-notice': 'General MBA admission notice',
    'executive-notice': 'Executive MBA admission notice', 'biotechnology-notice': 'M.Sc. Biotechnology notice',
    'business-analytics-department': 'Business Analytics department page', 'mba-department': 'General MBA department page',
    'pg-notification': '2026 PG admission notification',
};
/** Historical source references remain separate from live Course/CollegeCourse/Exam records. */
export function UniversityHyderabadProgrammeReview({ college }: { college: College }) {
    const review = matchUniversityHyderabadProgrammeReview(college);
    return review?<UniversityHyderabadReviewedProgrammePanel review={review}/>:null;
}
/** An official registry reference gets its own exact source gate and never masquerades as a published College. */
export function UniversityHyderabadRegistryProgrammeReview({row,retrievedOn}:{row:Parameters<typeof matchUniversityHyderabadRegistryProgrammeReview>[0];retrievedOn:unknown}){
    const review=matchUniversityHyderabadRegistryProgrammeReview(row,retrievedOn);
    return review?<UniversityHyderabadReviewedProgrammePanel review={review} registryContext/>:null;
}
function UniversityHyderabadReviewedProgrammePanel({review,registryContext=false}:{review:NonNullable<ReturnType<typeof matchUniversityHyderabadProgrammeReview>>;registryContext?:boolean}){
    return <SectionCard id={registryContext?UNIVERSITY_HYDERABAD_REGISTRY_PROGRAMME_SECTION:undefined} title="University of Hyderabad · 2026–27 programme references" icon="BookOpen">
        <div className="space-y-3">
            <div className="rounded-xl border border-navy-100 bg-muted/30 p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-navy-700">Historical issuer evidence · reviewed {review.reviewedOn}</p>
                {registryContext&&<p className="mt-2 text-sm font-semibold text-ink">Additional historical university-issued references, reviewed independently of the UGC listing above. This source record is not a published Admissionsathi college profile or verification of any current offering.</p>}
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">10 reviewed programme references from official university documents, not a complete programme list or current admission openings. Fees, seats and live college-course or exam relationships are not established by this review.</p>
                <p className="mt-2 text-sm font-semibold text-ink">3 exact catalogue degree candidates; 7 distinct awards not mapped. No candidate is a verified live programme relationship.</p>
            </div>
            {review.programmes.map(programme => <details key={programme.key} className="rounded-xl border border-line bg-white px-3 py-1">
                <summary className="min-h-11 cursor-pointer py-3 font-bold text-ink break-words focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">{programme.programmeTitle}</summary>
                <div className="space-y-3 border-t border-line py-3 text-sm leading-relaxed text-ink-soft">
                    <dl className="grid gap-2 sm:grid-cols-2">
                        <div><dt className="font-semibold text-ink">Qualification level</dt><dd>{programme.level}</dd></div>
                        <div><dt className="font-semibold text-ink">Published intake reference</dt><dd>2026–27{programme.issuerCohortLabel ? ` · cohort ${programme.issuerCohortLabel}` : ''}</dd></div>
                        <div><dt className="font-semibold text-ink">Explicit duration</dt><dd>{programme.explicitDurationSemesters} semesters{programme.explicitDurationMonths !== null ? ` / ${programme.explicitDurationMonths} months` : ' · months not established'}</dd></div>
                        <div><dt className="font-semibold text-ink">Study mode / schedule</dt><dd>{programme.studyMode ?? 'Not established in reviewed sources'}</dd></div>
                    </dl>
                    <div><h3 className="font-bold text-ink">Historical selection route</h3><ol className="mt-1 list-decimal space-y-1 pl-5">{programme.admissionRoute.selectionStages.map(stage => <li key={stage}>{stage}</li>)}</ol></div>
                    {programme.notes?.map(note => <p key={note}>{note}</p>)}
                    <div className="rounded-lg bg-muted/40 p-3">
                        <h3 className="font-semibold text-ink">Exact catalogue identity review</h3>
                        <p>{programme.canonicalCourseCandidate ? `Candidate only: ${programme.canonicalCourseCandidate.name}` : 'No exact reviewed canonical Course identity established.'} {programme.canonicalIdentityReview}</p>
                    </div>
                    <div><h3 className="font-semibold text-ink">Official sources</h3><ul className="mt-1 flex flex-wrap gap-x-3">{universityHyderabadProgrammeSources(review, programme).map(source => <li key={source.id} className="min-w-0"><a className="inline-flex min-h-11 items-center break-words text-xs font-semibold text-navy-700 underline underline-offset-4" href={source.url} target="_blank" rel="noopener noreferrer">{labels[source.id]}{source.pages.length ? ` · PDF pages ${source.pages.join(', ')}` : ''}<span className="sr-only"> (opens in a new tab)</span></a></li>)}</ul></div>
                </div>
            </details>)}
        </div>
    </SectionCard>;
}
