import 'server-only';
import { createHash } from 'node:crypto';
import { baseExamIssuerSourceUrl } from '@/lib/exam-calendar-display';

export const EXAM_BASE_DATE_FIELDS=['registrationStart','registrationEnd','examDateFrom','examDateTo','admitCardDate','resultDate','counsellingStart'] as const;
export type ExamBaseDateField=typeof EXAM_BASE_DATE_FIELDS[number];
type Fields=Partial<Record<ExamBaseDateField,unknown>> & {
    examYear?:unknown;shortName?:unknown;slug?:unknown;conductingBody?:unknown;officialWebsite?:unknown;
    status?:unknown;scheduleSourceUrl?:unknown;scheduleSourceRetrievedAt?:unknown;scheduleSourceFingerprint?:unknown;
};
export const EXAM_BASE_DATE_LABELS:Record<ExamBaseDateField,string>={
    registrationStart:'Registration starts',registrationEnd:'Registration ends',examDateFrom:'Examination starts',examDateTo:'Examination ends',
    admitCardDate:'Admit card date',resultDate:'Result date',counsellingStart:'Counselling starts',
};
export function emptyExamDate(value:unknown):boolean{return value===undefined||value===null||value==='';}
/** The base catalogue stores date-only claims. Preserve date precision and
 * reject a malformed or rolled calendar date rather than guessing. */
export function examScheduleDay(value:unknown):string|undefined {
    if(emptyExamDate(value))return undefined;
    const date=value instanceof Date?value:typeof value==='string'&&/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(value)?new Date(value):undefined;
    if(!date||!Number.isFinite(date.getTime()))return undefined;
    const day=date.toISOString().slice(0,10);
    return typeof value==='string'&&value.slice(0,10)!==day?undefined:day;
}
export function examScheduleToday(now:Date):string{return new Date(now.getTime()+330*60_000).toISOString().slice(0,10);}
export function hasBaseExamDates(exam:Fields):boolean{return EXAM_BASE_DATE_FIELDS.some(key=>!emptyExamDate(exam[key]));}
export function examBaseDateError(exam:Fields):string|undefined {
    if(!Number.isInteger(exam.examYear)||Number(exam.examYear)<2000||Number(exam.examYear)>2100)return 'Enter the actual integer examination year.';
    for(const field of EXAM_BASE_DATE_FIELDS)if(!emptyExamDate(exam[field])&&!examScheduleDay(exam[field]))return EXAM_BASE_DATE_LABELS[field]+' is invalid.';
    for(const [first,last] of [['registrationStart','registrationEnd'],['examDateFrom','examDateTo']] as const){
        const from=examScheduleDay(exam[first]),to=examScheduleDay(exam[last]);
        if(from&&to&&from>to)return EXAM_BASE_DATE_LABELS[last]+' precedes '+EXAM_BASE_DATE_LABELS[first].toLowerCase()+'.';
    }
}
export function baseExamSourceIdentity(exam:Fields,now=new Date()):{url:string;checkedOn:string}|undefined {
    const url=baseExamIssuerSourceUrl(exam.shortName,exam.officialWebsite,exam.scheduleSourceUrl,exam.slug);
    const checkedOn=examScheduleDay(exam.scheduleSourceRetrievedAt);
    return url&&checkedOn&&checkedOn>='2000-01-01'&&checkedOn<=examScheduleToday(now)?{url,checkedOn}:undefined;
}
/** This private hash binds the source attribution to the exact cycle/date
 * fields. It is not proof that the editor actually reviewed the remote page. */
export function baseExamSourceFingerprint(exam:Fields,now=new Date()):string|undefined {
    if(!hasBaseExamDates(exam)||examBaseDateError(exam))return undefined;
    const evidence=baseExamSourceIdentity(exam,now);if(!evidence)return undefined;
    return createHash('sha256').update(JSON.stringify({
        year:exam.examYear,slug:String(exam.slug??'').trim(),shortName:String(exam.shortName??'').trim(),conductingBody:String(exam.conductingBody??'').trim(),
        site:String(exam.officialWebsite??'').trim(),dates:EXAM_BASE_DATE_FIELDS.map(key=>examScheduleDay(exam[key])??null),
        url:evidence.url,checkedOn:evidence.checkedOn,
    })).digest('hex');
}
export type BaseExamScheduleEvidence={url:string;checkedOn:string;dates:{field:ExamBaseDateField;day:string}[]};
export function getBaseExamScheduleEvidence(exam:Fields,now=new Date()):BaseExamScheduleEvidence|null {
    if(exam.status!==undefined&&exam.status!=='published')return null;
    const source=baseExamSourceIdentity(exam,now),fingerprint=baseExamSourceFingerprint(exam,now);
    if(!source||!fingerprint||exam.scheduleSourceFingerprint!==fingerprint)return null;
    const dates=EXAM_BASE_DATE_FIELDS.flatMap(field=>{const day=examScheduleDay(exam[field]);return day?[{field,day}]:[];});
    return dates.length?{...source,dates}:null;
}
