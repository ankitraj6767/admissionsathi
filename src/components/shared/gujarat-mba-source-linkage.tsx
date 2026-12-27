import {SectionCard} from '@/components/shared/content-blocks';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {matchGujaratMbaCollege,matchGujaratMbaCourse} from '@/lib/gujarat-mba-source-linkage';
const cls='inline-flex min-h-11 items-center break-words text-sm font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700';
function SourceCard({review,view}:{review:NonNullable<ReturnType<typeof matchGujaratMbaCollege>>;view:'college'|'course'}){
 const p=review.issuerProgrammeReview;
 return <SectionCard id="gujarat-mba-source-evidence" title="Historical MBA programme evidence — Gujarat University" icon="BookOpenCheck">
  <div className="rounded-xl border border-line bg-page p-3">
   <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">Historical 2021–22 source · Not a stored programme relation</p>
   <h3 className="mt-1 font-extrabold text-navy-900">{p.title}</h3>
   <p className="mt-1 text-sm text-ink-soft">{p.school}, Ahmedabad · Postgraduate · Two years · Full-time.</p>
   <p className="mt-2 text-sm leading-relaxed text-ink-soft">The university’s curriculum effective in academic year 2021–22 describes the two-year full-time MBA separately from a three-year evening MBA. This reference is for the full-time programme only, not the evening programme or an MBA specialisation.</p>
   <p className="mt-2 text-xs leading-relaxed text-ink-soft">Historical source evidence, not a confirmed active college-course mapping or current offering, fee, seat, application or admission guarantee. Check current programme and mode with the university.</p>
   <div className="mt-2 flex flex-wrap gap-x-4">
    <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className={cls}>Official historical curriculum, page 2 ↗</a>
    <a href={p.issuerAdmissionsArchiveUrl} target="_blank" rel="noopener noreferrer" className={cls}>University admissions notices ↗</a>
   </div>
   <Link href={view==='college'?'/courses/mba':'/colleges/gujarat-university-ahmedabad/courses'} className="mt-2 inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-3 text-sm font-bold text-navy-700">{view==='college'?'Explore the separate MBA course guide':'Explore the university course catalogue'}</Link>
  </div>
 </SectionCard>;
}
export function GujaratMbaCollegeSourceEvidence({college,activeProgrammeCount}:{college:Parameters<typeof matchGujaratMbaCollege>[0];activeProgrammeCount:number|null}){
 const review=matchGujaratMbaCollege(college,activeProgrammeCount);return review?<SourceCard review={review} view="college"/>:null;
}
export function GujaratMbaCourseSourceEvidence({course}:{course:Parameters<typeof matchGujaratMbaCourse>[0]}){
 const review=matchGujaratMbaCourse(course);return review?<SourceCard review={review} view="course"/>:null;
}
