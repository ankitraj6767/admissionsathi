/** Public-safe rendering of issuer-linked exam dates. No synthetic records or invented time precision. */
export interface PublicExamDate {
    _id?: unknown; examShortName: string; examYear:number; event: string;
    description?: string; startDate?: Date | string; endDate?: Date | string; sessionLabel?:string;
    isTentative?:boolean; isKeyDate?:boolean;
}
const issuerHosts:Record<string,string[]>={
    'JEE Main':['jeemain.nta.nic.in','www.nta.gov.in','examination.nta.gov.in','nta.ac.in','cdnbbsr.s3waas.gov.in'],
    'JEE Advanced':['jeeadv.ac.in'],'NEET UG':['neet.nta.nic.in','www.nta.gov.in'],
    'NEET PG':['natboard.edu.in','www.natboard.edu.in'],'CUET UG':['cuet.nta.nic.in'],'CUET PG':['nta.gov.in','www.nta.gov.in','examination.nta.gov.in'],
    CAT:['iimcat.ac.in'],CLAT:['consortiumofnlus.ac.in','s3.ap-south-1.amazonaws.com'],
    BITSAT:['admissions.bits-pilani.ac.in'],GATE:['gate2027.iitm.ac.in'],
    XAT:['xatonline.in','applications.xatonline.in'],MAT:['mat.aima.in','www.aima.in'],
    AILET:['nationallawuniversitydelhi.in','2026.nationallawuniversitydelhi.in'],
    NIMCET:['nimcet.admissions.nic.in'],GPAT:['natboard.edu.in','www.natboard.edu.in'],
    'INI CET':['www.aiimsexams.ac.in','aiimsexams.ac.in'],
};
export function examDateSource(row:PublicExamDate):{url:string;reviewed:string}|null{
    const match=row.description?.match(/^Issuer: (https:\/\/[^;\s]+); reviewed (\d{4}-\d{2}-\d{2})\./);
    if(!match)return null;
    const reviewDate = new Date(match[2] + 'T00:00:00Z');
    if (!Number.isFinite(reviewDate.getTime()) || reviewDate.toISOString().slice(0, 10) !== match[2]) return null;
    try{
        const url=new URL(match[1]!);
        if(url.protocol!=='https:'||url.username||url.password||url.port||!issuerHosts[row.examShortName]?.includes(url.hostname))return null;
        if(url.hostname==='s3.ap-south-1.amazonaws.com'&&!url.pathname.startsWith('/files2027.consortiumofnlus.ac.in/'))return null;
        return {url:url.href,reviewed:match[2]!};
    }catch{return null;}
}
function asDate(value:Date|string|undefined):Date|null{
    if(!value)return null;const date=new Date(value);return Number.isFinite(date.getTime())?date:null;
}
const dateFormatter=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric'});
const timeFormatter=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit',hour12:true});
export function formatExamDate(value:Date|string|undefined,hasTime=false):string{
    const date=asDate(value);return date?dateFormatter.format(date)+(hasTime?', '+timeFormatter.format(date)+' IST':''):'Not announced';
}
export function examDateRange(row:PublicExamDate):string{
    // Only an explicit source precision marker permits displaying a time.
    const sourced=examDateSource(row);
    const start=formatExamDate(row.startDate,!!sourced&&row.description!.includes('Start time in IST.'));
    if(!row.endDate)return start;
    const end=formatExamDate(row.endDate,!!sourced&&row.description!.includes('End time in IST.'));
    return start===end?start:start+' to '+end;
}
export function selectExamCalendar<T extends PublicExamDate>(rows:readonly T[],year:number):T[]{
    const candidates=rows.filter(r=>r.examYear===year&&asDate(r.startDate)
        && !/\b(?:demo(?:nstration)?|illustrative|synthetic)\b/i.test((r.description??'')+' '+r.event) && !/\bunverified sample\b/i.test(r.event));
    const sourced=candidates.filter(examDateSource);
    // When source-backed data exists, avoid competing duplicate unsourced rows.
    const selected=sourced.length?sourced:candidates;
    const seen=new Set<string>();
    return [...selected].sort((a,b)=>asDate(a.startDate)!.getTime()-asDate(b.startDate)!.getTime()).filter(r=>{
        const key=r.event.toLowerCase().trim()+'|'+(r.sessionLabel??'')+'|'+asDate(r.startDate)!.toISOString()+'|'+(asDate(r.endDate)?.toISOString()??'');
        if(seen.has(key))return false;seen.add(key);return true;
    });
}

const istDayFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
export type ExamCalendarPhase = 'today' | 'future' | 'past' | 'unknown';

/** Date-window context only. Date-only notices must not acquire a fabricated
 * opening/cutoff time; even a timed event is not proof of live availability.
 * Compare calendar days in IST, including both ends of a published range. */
export function examCalendarPhase(startValue: Date | string | undefined, endValue: Date | string | undefined, now: Date): ExamCalendarPhase {
    const start = asDate(startValue);
    const end = endValue === undefined || endValue === null ? start : asDate(endValue);
    if (!start || !end || !Number.isFinite(now.getTime())) return 'unknown';
    const first = istDayFormatter.format(start), last = istDayFormatter.format(end), today = istDayFormatter.format(now);
    if (last < first) return 'unknown';
    if (last < today) return 'past';
    if (first > today) return 'future';
    return 'today';
}
