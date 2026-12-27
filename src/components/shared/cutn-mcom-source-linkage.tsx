import {SectionCard} from '@/components/shared/content-blocks';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {matchCutnMcomCollege,matchCutnMcomCourse} from '@/lib/cutn-mcom-source-linkage';

const cls='inline-flex min-h-11 items-center break-words text-sm font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700';
function SourceCard({review,view}:{review:NonNullable<ReturnType<typeof matchCutnMcomCollege>>;view:'college'|'course'}){
 const p=review.issuerProgrammeReview;
 return <SectionCard id="cutn-mcom-source-evidence" title="Official M.Com programme evidence — Central University of Tamil Nadu" icon="BookOpenCheck">
  <div className="rounded-xl border border-line bg-page p-3">
   <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">Source reference only · Not a stored programme relation</p>
   <h3 className="mt-1 font-extrabold text-navy-900">{p.title}</h3>
   <p className="mt-1 text-sm text-ink-soft">Department of Commerce, Thiruvarur · Postgraduate · Two years (four semesters) · Full-time, as described by the department.</p>
   <p className="mt-2 text-sm leading-relaxed text-ink-soft">The issuer’s 2027 CUET PG matrix lists M.Com under Commerce, test paper COQP08. Duration and study mode come from the department description, with separate historical syllabus corroboration; the matrix does not independently establish 2027 study mode.</p>
   <p className="mt-2 text-xs leading-relaxed text-ink-soft">This is official source evidence, not a confirmed active college-course mapping, application status, fee, seat or current admission guarantee. Confirm the applicable programme and cycle with the institution.</p>
   <div className="mt-2 flex flex-wrap gap-x-4">
    <a href={p.programmeSourceUrl} target="_blank" rel="noopener noreferrer" className={cls}>Department programme description ↗</a>
    <a href={p.historicalCurriculum.sourceUrl} target="_blank" rel="noopener noreferrer" className={cls}>Historical syllabus (2022), page 2 ↗</a>
    <a href={p.admissionsListing.sourceUrl} target="_blank" rel="noopener noreferrer" className={cls}>2027 programme matrix, page 1 ↗</a>
    <a href={p.admissionsListing.admissionsUrl} target="_blank" rel="noopener noreferrer" className={cls}>Issuer admissions notices ↗</a>
   </div>
   <Link href={view==='college'?'/courses/m-com':'/colleges/central-university-of-tamil-nadu-tiruvarur/courses'} className="mt-2 inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-3 text-sm font-bold text-navy-700">{view==='college'?'Explore the separate M.Com course guide':'Explore the university course catalogue'}</Link>
  </div>
 </SectionCard>;
}
export function CutnMcomCollegeSourceEvidence({college,activeProgrammeCount}:{college:Parameters<typeof matchCutnMcomCollege>[0];activeProgrammeCount:number|null}){
 const review=matchCutnMcomCollege(college,activeProgrammeCount);return review?<SourceCard review={review} view="college"/>:null;
}
export function CutnMcomCourseSourceEvidence({course}:{course:Parameters<typeof matchCutnMcomCourse>[0]}){
 const review=matchCutnMcomCourse(course);return review?<SourceCard review={review} view="course"/>:null;
}
