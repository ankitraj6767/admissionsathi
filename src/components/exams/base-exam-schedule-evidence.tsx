import { SectionCard } from '@/components/shared/content-blocks';
import { SafeLink } from '@/components/shared/safe-link';
import { EXAM_BASE_DATE_LABELS, type BaseExamScheduleEvidence, type ExamBaseDateField } from '@/lib/exam-base-schedule';
import { formatExamDate } from '@/lib/exam-calendar-display';

/** These are source-linked recorded dates, never inferred events or proof
 * that registration is still open. Source note remains internal to editors. */
export function BaseExamScheduleSource({evidence}:{evidence:BaseExamScheduleEvidence}) {
    return <p className="mt-2 text-xs leading-relaxed text-ink-soft"><SafeLink href={evidence.url} className="font-semibold text-navy-700 underline">Recorded issuer notice</SafeLink> · source checked <time dateTime={evidence.checkedOn}>{formatExamDate(evidence.checkedOn)}</time>. Confirm current dates with the issuer.</p>;
}
export function baseExamFieldsForSection(section:string):readonly ExamBaseDateField[]|undefined {
    if(section==='application')return ['registrationStart','registrationEnd'];
    if(section==='admit-card')return ['admitCardDate'];
    if(section==='result')return ['resultDate'];
    return undefined;
}
export function BaseExamSchedule({evidence,fields}:{evidence:BaseExamScheduleEvidence;fields?:readonly ExamBaseDateField[]}) {
    const dates=evidence.dates.filter(row=>!fields||fields.includes(row.field));
    if(!dates.length)return null;
    return <SectionCard title="Source-linked catalogue dates" icon="CalendarDays">
        <dl className="grid gap-2 sm:grid-cols-2">
            {dates.map(({field,day})=><div key={field} className="min-w-0 rounded-xl border border-line bg-page p-3">
                <dt className="text-xs font-semibold text-ink-soft">{EXAM_BASE_DATE_LABELS[field]}</dt>
                <dd className="mt-1 text-sm font-bold text-ink"><time dateTime={day}>{formatExamDate(day)}</time></dd>
            </div>)}
        </dl>
        <BaseExamScheduleSource evidence={evidence}/>
    </SectionCard>;
}
