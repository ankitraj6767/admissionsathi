import 'server-only';
import {getOfficialExamCatalogueRecords,resolveRetiredOfficialExamSlug,OFFICIAL_EXAM_COUNTS,parseOfficialExamFilters,type OfficialExamRecord,type OfficialExamEvent} from './official-exam-catalogue';
import {getOfficialExamEditionNotice,officialExamDisplayEvents} from './official-exam-edition-notices';

export const OFFICIAL_EXAM_CALENDAR_ROUTE='/official-exam-calendar';
export const OFFICIAL_EXAM_CALENDAR_PAGE_SIZE=36;
export const OFFICIAL_EXAM_CALENDAR_TIMINGS=['today-or-later','past'] as const;
type EvidenceKind='base'|'date-precision'|'newer-edition';
export type OfficialExamCalendarRow=OfficialExamEvent&{
    id:string;examSlug:string;examName:string;shortName:string;issuer:string;
    edition:number;category:string;level:string;reviewedOn:string;evidenceKind:EvidenceKind;
};
type IndexedRow={row:OfficialExamCalendarRow;search:string};
const dayInIndia=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'});
const base=getOfficialExamCatalogueRecords();
const exactExamSlugs=new Map(base.map(row=>[row.slug,row.name]));
function buildCalendar():IndexedRow[]{
    const rows:IndexedRow[]=[];
    const seen=new Set<string>();
    function append(exam:OfficialExamRecord,edition:number,event:OfficialExamEvent,reviewedOn:string,evidenceKind:EvidenceKind){
        const id=exam.slug+'|'+edition+'|'+event.key;
        if(seen.has(id))throw new Error('Duplicate reviewed exam calendar milestone');
        seen.add(id);
        rows.push({row:{...event,id,examSlug:exam.slug,examName:exam.name,shortName:exam.shortName,issuer:exam.conductingBody,edition,category:exam.category,level:exam.level,reviewedOn,evidenceKind},
            search:[exam.name,exam.shortName,exam.slug,exam.conductingBody,...exam.aliases].join(' ').toLowerCase()});
    }
    for(const exam of base){
        const followup=getOfficialExamEditionNotice(exam.slug);
        for(const e of officialExamDisplayEvents(exam)){
            const refined=followup?.kind==='date-precision'&&followup.events.some(v=>v.key===e.key);
            append(exam,exam.examYear,e,refined&&followup?followup.reviewedOn:exam.reviewedOn,refined?'date-precision':'base');
        }
        if(followup?.kind==='newer-edition'){
            for(const e of followup.events)append(exam,followup.examYear,{...e,sourceUrl:followup.sourceUrl},followup.reviewedOn,'newer-edition');
        }
    }
    return rows;
}
const calendar=buildCalendar();
export const OFFICIAL_EXAM_CALENDAR_COUNTS={
    baseMilestones:calendar.filter(e=>e.row.evidenceKind!=='newer-edition').length,
    editionSupplementMilestones:calendar.filter(e=>e.row.evidenceKind==='newer-edition').length,
    refinedMilestones:calendar.filter(e=>e.row.evidenceKind==='date-precision').length,
    total:calendar.length,
    examsWithDates:new Set(calendar.map(e=>e.row.examSlug)).size,
};
if(OFFICIAL_EXAM_CALENDAR_COUNTS.baseMilestones!==OFFICIAL_EXAM_COUNTS.events)throw new Error('Base milestone count mismatch');
export const OFFICIAL_EXAM_CALENDAR_YEARS=[...new Set(calendar.map(e=>e.row.edition))].sort((a,b)=>b-a);
type Params=Record<string,string|string[]|undefined>;
export type OfficialExamCalendarFilters={q:string;exam:string;year:string;category:string;from:string;to:string;timing:string;page:number;rangeInvalid:boolean};
function exactDay(raw:unknown):string{
    if(typeof raw!=='string'||!/^(?:20\d{2}|2100)-\d{2}-\d{2}$/.test(raw))return '';
    const d=new Date(raw+'T00:00:00Z');
    return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===raw?raw:'';
}
export function parseOfficialExamCalendarFilters(params:Params):OfficialExamCalendarFilters{
    const core=parseOfficialExamFilters(params);
    const from=exactDay(params.from),to=exactDay(params.to);
    const resolvedExam=typeof params.exam==='string'&&params.exam.length<=120?resolveRetiredOfficialExamSlug(params.exam):'';
    const exam=exactExamSlugs.has(resolvedExam)?resolvedExam:'';
    const year=OFFICIAL_EXAM_CALENDAR_YEARS.find(y=>String(y)===params.year);
    const timing=OFFICIAL_EXAM_CALENDAR_TIMINGS.find(t=>t===params.timing)??'';
    return {q:core.q,category:core.category,exam,year:year===undefined?'':String(year),from,to,timing,page:core.page,rangeInvalid:!!from&&!!to&&from>to};
}
export function officialExamCalendarExamName(slug:string):string|undefined{return exactExamSlugs.get(slug);}
export function officialExamCalendarHref(input:OfficialExamCalendarFilters,page=1):string{
    const f=parseOfficialExamCalendarFilters({...input,page:String(page),rangeInvalid:undefined});
    const query=new URLSearchParams();
    for(const key of ['q','exam','year','category','from','to','timing'] as const)if(f[key])query.set(key,f[key]);
    if(f.page>1)query.set('page',String(f.page));
    return OFFICIAL_EXAM_CALENDAR_ROUTE+(query.size?'?'+query.toString():'');
}
function bounds(row:OfficialExamCalendarRow):[string,string]{return [row.date.slice(0,10),(row.endDate??row.date).slice(0,10)];}
export function sourceCalendarDateLabel(row:OfficialExamCalendarRow,today:string):string{
    const [first,last]=bounds(row);
    if(last<today)return 'Past dated notice';
    if(first>today)return 'Future dated notice';
    return 'Date interval includes today';
}
export function searchOfficialExamCalendar(input:OfficialExamCalendarFilters,now=new Date()){
    const f=parseOfficialExamCalendarFilters({...input,page:String(input.page),rangeInvalid:undefined});
    const today=dayInIndia.format(now);
    const terms=f.q.toLowerCase().split(' ').filter(Boolean);
    const filtered=f.rangeInvalid?[]:calendar.filter(({row,search})=>{
        const [first,last]=bounds(row);
        if((f.exam&&row.examSlug!==f.exam)||(f.year&&String(row.edition)!==f.year)||(f.category&&row.category!==f.category))return false;
        // Inclusive overlap on calendar dates. Day-only source values never
        // acquire a time; the source start/end precision is retained in output.
        if((f.from&&last<f.from)||(f.to&&first>f.to))return false;
        if((f.timing==='today-or-later'&&last<today)||(f.timing==='past'&&last>=today))return false;
        return terms.every(t=>search.includes(t));
    });
    // Today's and future intervals nearest-first, then past intervals newest-first.
    // The same IST day defines both the filter and ordering; a deterministic id
    // tie-break keeps pagination stable through the day.
    const rows=filtered.map(e=>e.row).sort((a,b)=>{
        const [,ae]=bounds(a),[,be]=bounds(b);
        const ap=ae<today,bp=be<today;
        if(ap!==bp)return ap?1:-1;
        const d=ap?be.localeCompare(ae):a.date.localeCompare(b.date);
        return d||a.date.localeCompare(b.date)||a.id.localeCompare(b.id);
    });
    const pageCount=Math.max(1,Math.ceil(rows.length/OFFICIAL_EXAM_CALENDAR_PAGE_SIZE));
    const page=Math.min(f.page,pageCount),offset=(page-1)*OFFICIAL_EXAM_CALENDAR_PAGE_SIZE;
    return {today,total:rows.length,pageCount,page,start:rows.length?offset+1:0,end:Math.min(offset+OFFICIAL_EXAM_CALENDAR_PAGE_SIZE,rows.length),rows:rows.slice(offset,offset+OFFICIAL_EXAM_CALENDAR_PAGE_SIZE),rangeInvalid:f.rangeInvalid};
}
