import { validPublicEvidenceUrl } from '@/lib/public-evidence-url';
import { safeCatalogueEvidenceUrl } from '@/lib/catalogue-quality';
import { expandedExamIssuerHosts, expandedExamIssuerBySlug } from '@/lib/exam-identity-issuer-hosts';

/** Public-safe rendering of issuer-linked exam dates. No synthetic records or invented time precision. */
export interface PublicExamDate {
    _id?: unknown; examShortName: string; examYear:number; event: string;
    description?: string; startDate?: Date | string; endDate?: Date | string; sessionLabel?:string;
    sourceUrl?: string; sourceRetrievedAt?: Date | string;
    isTentative?:boolean; isKeyDate?:boolean;
}
const issuerHosts:Record<string,string[]>={
    ...expandedExamIssuerHosts,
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
/** Require a recorded issuer-domain relationship, not a generic HTTPS link.
 * Known national exam hosts use reviewed exact allowlists; for an otherwise
 * unknown exam, only the exact recorded official website host is accepted.
 * This is source attribution rather than independent notice verification. */
const issuerBySlug:Record<string,string>={...expandedExamIssuerBySlug,'jee-main':'JEE Main','jee-advanced':'JEE Advanced','neet-ug':'NEET UG','neet-pg':'NEET PG','cuet-ug':'CUET UG','cuet-pg':'CUET PG',cat:'CAT',clat:'CLAT',bitsat:'BITSAT',gate:'GATE',xat:'XAT',mat:'MAT',ailet:'AILET',nimcet:'NIMCET',gpat:'GPAT','ini-cet':'INI CET'};
export function baseExamIssuerSourceUrl(shortName:unknown,officialWebsite:unknown,value:unknown,slug?:unknown):string|undefined {
    if(!validPublicEvidenceUrl(value))return undefined;
    const safe=safeCatalogueEvidenceUrl(value);if(!safe)return undefined;
    const url=new URL(safe);
    const key=(typeof slug==='string'&&Object.hasOwn(issuerBySlug,slug)?issuerBySlug[slug]:undefined)??(typeof shortName==='string'?Object.keys(issuerHosts).find(name=>name.toLowerCase()===shortName.trim().toLowerCase()):undefined);
    if(key){
        if(!issuerHosts[key].includes(url.hostname))return undefined;
        if(url.hostname==='s3.ap-south-1.amazonaws.com'&&!url.pathname.startsWith('/files2027.consortiumofnlus.ac.in/'))return undefined;
        return url.href;
    }
    if(!validPublicEvidenceUrl(officialWebsite))return undefined;
    const portal=safeCatalogueEvidenceUrl(officialWebsite);
    if(!portal)return undefined;
    const normalize=(host:string)=>host.toLowerCase().replace(/^www\./,'');
    return normalize(new URL(portal).hostname)===normalize(url.hostname)?url.href:undefined;
}
function legacyExamDateSource(row:PublicExamDate):ExamDateEvidence|null{
    const match=typeof row.description==='string'?row.description.match(/^Issuer: (https:\/\/[^;\s]+); reviewed (\d{4}-\d{2}-\d{2})\./):null;
    if(!match||!validPublicEvidenceUrl(match[1]))return null;
    const reviewDate = new Date(match[2] + 'T00:00:00Z');
    if (!Number.isFinite(reviewDate.getTime()) || reviewDate.toISOString().slice(0, 10) !== match[2]) return null;
    try{
        const url=new URL(match[1]!);
        if(url.protocol!=='https:'||url.username||url.password||url.port||!issuerHosts[row.examShortName]?.includes(url.hostname))return null;
        if(url.hostname==='s3.ap-south-1.amazonaws.com'&&!url.pathname.startsWith('/files2027.consortiumofnlus.ac.in/'))return null;
        return {url:url.href,reviewed:match[2]!,kind:'legacy'};
    }catch{return null;}
}
type ExamDateEvidence = { url:string; reviewed:string; kind:'legacy'|'structured' };
const supplied = (value:unknown) => value !== undefined;
function checkedDay(value:unknown):string|undefined {
    const date=value instanceof Date?value:typeof value==='string'&&/^\d{4}-\d{2}-\d{2}(?:$|T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$)/.test(value)?new Date(value):undefined;
    if(!date||!Number.isFinite(date.getTime()))return undefined;
    const day=date.toISOString().slice(0,10);
    return typeof value==='string'&&value.slice(0,10)!==day?undefined:day;
}

/** Current structured evidence supersedes an absent legacy marker, but a
 * partial/malformed/conflicting structured record must not fall back to stale
 * attribution. Exact host, actual checked day and Indian cycle window are
 * required; this is recorded evidence, not independent verification. */
export function examDateSource(row:PublicExamDate):ExamDateEvidence|null {
    const legacy=legacyExamDateSource(row);
    if(!supplied(row.sourceUrl)&&!supplied(row.sourceRetrievedAt))return legacy;
    if(!Number.isInteger(row.examYear)||row.examYear<2000||row.examYear>2100
        ||!Object.hasOwn(issuerHosts,row.examShortName))return null;
    const url=baseExamIssuerSourceUrl(row.examShortName,undefined,row.sourceUrl);
    const reviewed=checkedDay(row.sourceRetrievedAt);
    const today=istDayFormatter.format(new Date());
    const start=checkedDay(row.startDate)?asDate(row.startDate):null;
    const end=row.endDate===undefined||row.endDate===null?start:checkedDay(row.endDate)?asDate(row.endDate):null;
    if(!url||!reviewed||reviewed<'2000-01-01'||reviewed>today||!start||!end||start>end
        ||/\b(?:demo(?:nstration)?|illustrative|synthetic|unverified sample)\b/i.test((row.description??'')+' '+row.event))return null;
    const first=istDayFormatter.format(start),last=istDayFormatter.format(end);
    if(first<`${row.examYear-1}-01-01`||last>`${row.examYear}-12-31`)return null;
    if(/^Issuer:/i.test(row.description??'')){
        if(!legacy||legacy.url!==url||legacy.reviewed!==reviewed)return null;
        return legacy; // exact corroboration preserves known original precision
    }
    return {url,reviewed,kind:'structured'};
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
    const start=formatExamDate(row.startDate,sourced?.kind==='legacy'&&!!row.description?.includes('Start time in IST.'));
    if(!row.endDate)return start;
    const end=formatExamDate(row.endDate,sourced?.kind==='legacy'&&!!row.description?.includes('End time in IST.'));
    return start===end?start:start+' to '+end;
}
export function selectExamCalendar<T extends PublicExamDate>(rows:readonly T[],year:number, options:{preserveReviewedOverride?:boolean;expectedShortName?:string}={}):T[]{
    const candidates=rows.filter(r=>r.examYear===year&&asDate(r.startDate)
        && (!options.expectedShortName || r.examShortName===options.expectedShortName)
        && (!options.preserveReviewedOverride || examDateSource(r)?.kind!=='structured')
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
