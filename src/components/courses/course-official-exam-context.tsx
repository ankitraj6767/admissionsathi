import {IntentLink as Link} from '@/components/ui/intent-link';
import {SectionCard} from '@/components/shared/content-blocks';
import {exactOfficialExamCourseContext,officialExamCourseContextHref} from '@/lib/official-exam-course-discovery';

const linkClass='inline-flex min-h-11 max-w-full items-center rounded-xl border border-line px-3 py-2 text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';
export function CourseOfficialExamContext({course}:{course:{slug:string;name:string;level:string}}){
    const context=exactOfficialExamCourseContext(course);
    const href=officialExamCourseContextHref(course);
    return <SectionCard title="Official exam source context" icon="BookOpenCheck" description="Research issuer-reviewed exam references independently of recorded catalogue entrance exams.">
        {context&&href?<div className="min-w-0 rounded-xl border border-line bg-navy-50 p-4">
            <p className="break-words font-extrabold text-navy-900">{context.name}</p>
            <p className="mt-1 text-sm font-semibold text-ink">{context.level} · {context.count} reviewed source {context.count===1?'exam identity':'exam identities'} with this exact course context</p>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">These records describe reviewed programme context only. They are not a list of exams accepted by every institution, an eligibility decision or a guarantee of admission. Check the relevant issuer, institution, programme and admission cycle.</p>
            <Link href={href} className={'mt-3 '+linkClass}>Explore matching official exam sources →</Link>
        </div>:<><p className="text-sm leading-relaxed text-ink-soft">No exact matching course identity was found in the reviewed source contexts. This does not mean an examination is unavailable or unnecessary.</p><Link href="/official-exam-catalogue" className={'mt-2 '+linkClass}>Browse the official exam source catalogue →</Link></>}
    </SectionCard>;
}
