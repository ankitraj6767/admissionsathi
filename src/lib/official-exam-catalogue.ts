import 'server-only';
import { z } from 'zod';
import cohort1 from '../../data/verified/exam-identities-cohort-1.json';
import cohort2 from '../../data/verified/exam-identities-cohort-2.json';
import cohort3 from '../../data/verified/exam-identities-cohort-3.json';
import cohort4 from '../../data/verified/exam-identities-cohort-4.json';
import cohort5 from '../../data/verified/exam-identities-cohort-5.json';
import cohort6 from '../../data/verified/exam-identities-cohort-6.json';
import cohort7 from '../../data/verified/exam-identities-cohort-7.json';
import cohort8 from '../../data/verified/exam-identities-cohort-8.json';
import cohort46 from "../../data/verified/exam-identities-cohort-46.json";
import cohort45 from "../../data/verified/exam-identities-cohort-45.json";
import cohort44 from "../../data/verified/exam-identities-cohort-44.json";
import cohort43 from "../../data/verified/exam-identities-cohort-43.json";
import cohort42 from "../../data/verified/exam-identities-cohort-42.json";
import cohort41 from "../../data/verified/exam-identities-cohort-41.json";
import cohort40 from "../../data/verified/exam-identities-cohort-40.json";
import cohort39 from "../../data/verified/exam-identities-cohort-39.json";
import cohort38 from "../../data/verified/exam-identities-cohort-38.json";
import cohort37 from "../../data/verified/exam-identities-cohort-37.json";
import cohort36 from "../../data/verified/exam-identities-cohort-36.json";
import cohort35 from "../../data/verified/exam-identities-cohort-35.json";
import cohort34 from "../../data/verified/exam-identities-cohort-34.json";
import cohort33 from "../../data/verified/exam-identities-cohort-33.json";
import cohort32 from "../../data/verified/exam-identities-cohort-32.json";
import cohort31 from "../../data/verified/exam-identities-cohort-31.json";
import cohort30 from "../../data/verified/exam-identities-cohort-30.json";
import cohort29 from "../../data/verified/exam-identities-cohort-29.json";
import cohort28 from "../../data/verified/exam-identities-cohort-28.json";
import cohort27 from "../../data/verified/exam-identities-cohort-27.json";
import cohort26 from "../../data/verified/exam-identities-cohort-26.json";
import cohort25 from "../../data/verified/exam-identities-cohort-25.json";
import cohort24 from "../../data/verified/exam-identities-cohort-24.json";
import cohort23 from "../../data/verified/exam-identities-cohort-23.json";
import cohort22 from "../../data/verified/exam-identities-cohort-22.json";
import cohort21 from "../../data/verified/exam-identities-cohort-21.json";
import cohort20 from "../../data/verified/exam-identities-cohort-20.json";
import cohort19 from "../../data/verified/exam-identities-cohort-19.json";
import cohort18 from "../../data/verified/exam-identities-cohort-18.json";
import cohort17 from "../../data/verified/exam-identities-cohort-17.json";
import cohort16 from "../../data/verified/exam-identities-cohort-16.json";
import cohort15 from "../../data/verified/exam-identities-cohort-15.json";
import cohort14 from "../../data/verified/exam-identities-cohort-14.json";
import cohort13 from "../../data/verified/exam-identities-cohort-13.json";
import cohort12 from "../../data/verified/exam-identities-cohort-12.json";
import cohort11 from "../../data/verified/exam-identities-cohort-11.json";
import cohort10 from "../../data/verified/exam-identities-cohort-10.json";
import cohort9 from '../../data/verified/exam-identities-cohort-9.json';
import { expandedExamIssuerHosts, expandedExamIssuerBySlug, exactExamIssuerQueryUrls } from './exam-identity-issuer-hosts';

export const OFFICIAL_EXAM_ROUTE = '/official-exam-catalogue';
export const OFFICIAL_EXAM_PAGE_SIZE = 24;
export const EXAM_LEVELS = ['National', 'State', 'University', 'International'] as const;
export const EXAM_CATEGORIES = ['Engineering','Medical','Management','Law','Design','Pharmacy','Nursing','Agriculture','Arts & Humanities','Commerce','Computer Applications','University Entrance'] as const;
const bounded = (n: number) => z.string().trim().min(1).max(n);
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}\+05:30)?$/);
const url = z.string().url().max(1500);
const event = z.object({key:slug,event:bounded(200),date,endDate:date.optional(),sourceUrl:url,tentative:z.boolean(),note:bounded(260).optional()}).strict();
const record = z.object({
    slug,name:bounded(220),shortName:bounded(40),examYear:z.number().int().min(2000).max(2100),
    conductingBody:bounded(200),level:z.enum(EXAM_LEVELS),category:z.enum(EXAM_CATEGORIES),
    mode:z.array(z.enum(['Online (CBT)','Offline (Pen & Paper)','Hybrid'])).max(3),
    officialWebsite:url,identitySource:url,purpose:bounded(900),aliases:z.array(bounded(220)).max(15),
    additionalSources:z.array(url).max(30),
    courseLinks:z.array(z.object({slug,name:bounded(220),level:z.enum(['Undergraduate','Postgraduate','Integrated','Diploma','Doctorate']),sourceUrl:url}).strict()).max(30),
    institutionReferences:z.array(z.object({name:bounded(220),programmes:bounded(500),sourceUrl:url}).strict()).max(60),
    events:z.array(event).max(60),
}).strict();
const manifest = z.object({
    schemaVersion:z.literal(1),reviewedOn:z.string().date(),purpose:bounded(500),notes:z.array(bounded(1200)).min(1),
    exams:z.array(record).min(1).max(1000),
}).strict();

export type OfficialExamEvent = z.infer<typeof event>;
export type OfficialExamRecord = z.infer<typeof record> & { reviewedOn: string; cohort: number };
const identityKey = (v: string) => v.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
function validIssuerUrl(raw: string, hosts: readonly string[], exactQueryUrls: readonly string[]): boolean {
    try {
        const u = new URL(raw);
        return u.protocol === 'https:' && !u.username && !u.password && !u.port && (!u.search || exactQueryUrls.includes(raw)) && hosts.includes(u.hostname);
    } catch { return false; }
}
function exactDate(raw: string): Date {
    const dayOnly=raw.length===10;
    const value=new Date(dayOnly?raw+'T00:00:00+05:30':raw);
    const local=new Date(value.getTime()+330*60_000);
    if(!Number.isFinite(local.getTime())||local.toISOString().slice(0,dayOnly?10:19)!==raw.slice(0,dayOnly?10:19)) throw new Error('Invalid reviewed exam date');
    return value;
}

/** Validate the tracked source manifests without importing database code or reading a live catalogue. */
export function readOfficialExamManifests(inputs: readonly unknown[]): OfficialExamRecord[] {
    const seen=new Set<string>();
    return inputs.flatMap((input,index)=>{
        const m=manifest.parse(input);
        return m.exams.map(row=>{
            // CUET PG was intentionally kept in the core calendar issuer map before expansion.
            // Preserve the exact one existing source exception, not a generic URL fallback.
            const coreCuetPg=row.slug==='cuet-pg'&&row.shortName==='CUET PG';
            if(!coreCuetPg&&(expandedExamIssuerBySlug[row.slug]!==row.shortName||!Object.hasOwn(expandedExamIssuerHosts,row.shortName))) throw new Error('Unknown reviewed issuer mapping');
            const hosts=coreCuetPg?['nta.gov.in','www.nta.gov.in','examination.nta.gov.in']:expandedExamIssuerHosts[row.shortName];
            const exactQueryUrls=Object.hasOwn(exactExamIssuerQueryUrls,row.slug)?exactExamIssuerQueryUrls[row.slug]:[];
            const urls=[row.officialWebsite,row.identitySource,...row.additionalSources,...row.events.map(e=>e.sourceUrl)];
            if(urls.some(u=>!validIssuerUrl(u,hosts,exactQueryUrls))) throw new Error('Unapproved exam evidence destination');
            const pins=new Set([row.officialWebsite,row.identitySource,...row.additionalSources]);
            if([...row.courseLinks,...row.institutionReferences].some(x=>!pins.has(x.sourceUrl)||!validIssuerUrl(x.sourceUrl,hosts,exactQueryUrls))) throw new Error('Unpinned exam relationship');
            const keys=new Set([row.slug,row.shortName,row.name,...row.aliases].map(identityKey));
            for(const key of keys){if(!key||seen.has(key))throw new Error('Duplicate exam identity');seen.add(key);}
            const eventKeys=new Set<string>();
            for(const e of row.events){
                if(eventKeys.has(e.key))throw new Error('Duplicate calendar milestone');
                eventKeys.add(e.key);
                if(exactDate(e.date)>exactDate(e.endDate??e.date)||e.date.slice(0,10)<(row.examYear-1)+'-01-01'||(e.endDate??e.date).slice(0,10)>row.examYear+'-12-31')throw new Error('Exam event outside edition window');
            }
            return {...row,reviewedOn:m.reviewedOn,cohort:index+1};
        });
    });
}
const catalogue=readOfficialExamManifests([cohort1,cohort2,cohort3,cohort4,cohort5,cohort6,cohort7,cohort8,cohort9,cohort10,cohort11,cohort12,cohort13,cohort14,cohort15,cohort16,cohort17,cohort18,cohort19,cohort20,cohort21,cohort22,cohort23,cohort24,cohort25,cohort26,cohort27,cohort28,cohort29,cohort30,cohort31,cohort32,cohort33,cohort34,cohort35,cohort36,cohort37,cohort38,cohort39,cohort40,cohort41,cohort42,cohort43,cohort44,cohort45,cohort46]);
export function getOfficialExamCatalogueRecords(): readonly OfficialExamRecord[] { return catalogue; }
/** One reviewed retired duplicate source slug. This is not general alias resolution. */
export function resolveRetiredOfficialExamSlug(slug:string):string { return slug==='dpu-gbsrc-entrance'?'dpu-aie-test':slug; }
export const OFFICIAL_EXAM_COUNTS={
    identities:catalogue.length,events:catalogue.reduce((n,e)=>n+e.events.length,0),
    courseCandidates:catalogue.reduce((n,e)=>n+e.courseLinks.length,0),
    institutionReferences:catalogue.reduce((n,e)=>n+e.institutionReferences.length,0),
    reviewedOn:[...new Set(catalogue.map(e=>e.reviewedOn))].sort().at(-1)!,
};
export const OFFICIAL_EXAM_YEARS=[...new Set(catalogue.map(r=>r.examYear))].sort((a,b)=>b-a);
export const OFFICIAL_EXAM_SORTED_CATEGORIES=[...EXAM_CATEGORIES].sort();

type Params=Record<string,string|string[]|undefined>;
export type OfficialExamFilters={q:string;level:string;category:string;year:string;page:number};
const queryText=(value:unknown):string=>{
    if(typeof value!=='string'||value.length>80)return '';
    const q=value.normalize('NFKC').trim().replace(/\s+/g,' ');
    // Bounded common exam/institution search syntax. Never accept email, URL, controls or token query fragments.
    return q.length<=80&&/^[\p{L}\p{N} .&()+/-]*$/u.test(q)?q:'';
};
export function parseOfficialExamFilters(params:Params):OfficialExamFilters {
    const level=EXAM_LEVELS.find(v=>v===params.level)??'';
    const category=EXAM_CATEGORIES.find(v=>v===params.category)??'';
    const year=OFFICIAL_EXAM_YEARS.find(v=>String(v)===params.year);
    const page=typeof params.page==='string'&&/^[1-9]\d{0,3}$/.test(params.page)?Number(params.page):1;
    return {q:queryText(params.q),level,category,year:year===undefined?'':String(year),page};
}
export function officialExamPageHref(input:OfficialExamFilters,page:number):string{
    const f=parseOfficialExamFilters({q:input.q,level:input.level,category:input.category,year:input.year,page:String(page)});
    const params=new URLSearchParams();
    if(f.q)params.set('q',f.q);
    if(f.level)params.set('level',f.level);
    if(f.category)params.set('category',f.category);
    if(f.year)params.set('year',f.year);
    if(f.page>1)params.set('page',String(f.page));
    return OFFICIAL_EXAM_ROUTE+(params.size?'?'+params.toString():'');
}
export function searchOfficialExamCatalogue(input:OfficialExamFilters,sourceRows:readonly OfficialExamRecord[]=catalogue){
    const f=parseOfficialExamFilters({q:input.q,level:input.level,category:input.category,year:input.year,page:String(input.page)});
    const terms=f.q.toLowerCase().split(' ').filter(Boolean);
    const rows=sourceRows.filter(r=>{
        if((f.level&&r.level!==f.level)||(f.category&&r.category!==f.category)||(f.year&&String(r.examYear)!==f.year))return false;
        const searchable=[r.name,r.shortName,r.slug,r.conductingBody,...r.aliases].join(' ').toLowerCase();
        return terms.every(q=>searchable.includes(q));
    }).sort((a,b)=>b.examYear-a.examYear||a.name.localeCompare(b.name,'en-IN')||a.slug.localeCompare(b.slug,'en-IN'));
    const pageCount=Math.max(1,Math.ceil(rows.length/OFFICIAL_EXAM_PAGE_SIZE));
    const page=Math.min(f.page,pageCount),start=(page-1)*OFFICIAL_EXAM_PAGE_SIZE;
    return {total:rows.length,pageCount,page,start:rows.length?start+1:0,end:Math.min(start+OFFICIAL_EXAM_PAGE_SIZE,rows.length),rows:rows.slice(start,start+OFFICIAL_EXAM_PAGE_SIZE)};
}
const istDay = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'});
export function examEditionLabel(row:OfficialExamRecord,now=new Date()):string{
    const today=istDay.format(now);
    if(row.examYear<Number(today.slice(0,4)))return 'Historical edition';
    // Same-year past exam events are not a current admissions claim. An application-only record does not prove the exam happened.
    if(row.examYear===Number(today.slice(0,4))&&row.events.some(e=>e.key==='exam'||e.key.startsWith('attempt'))&&row.events.every(e=>(e.endDate??e.date).slice(0,10)<today))return 'Historical notice';
    return 'Issuer-listed edition';
}
const fmtDate=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric'});
const fmtTime=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit',hour12:true});
export function formatOfficialExamDate(raw:string):string{
    const value=exactDate(raw);
    return fmtDate.format(value)+(raw.length>10?', '+fmtTime.format(value)+' IST':'');
}
