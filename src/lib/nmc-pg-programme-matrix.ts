import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import raw from '../../data/verified/nmc-pg-programme-matrix-2026-27.json';

import { NMC_PG_ROUTE,NMC_PG_SOURCE } from './nmc-pg-source';
export { NMC_PG_ROUTE,NMC_PG_SOURCE,NBEMS_NEET_PG_SOURCE,MCC_PG_COUNSELLING_SOURCE } from './nmc-pg-source';
const text=(n:number)=>z.string().min(1).max(n);
const code=text(40);
const owner=z.enum(['Govt.','Pvt','Deemed']);
const courseType=z.enum(['Diploma','Broad Speciality','Long Duration Courses']);
const ordinal=(max:number)=>z.number().int().min(0).max(max);
const identity=z.object({sourceId:text(90),sourceInstitutionIndex:ordinal(753),code:text(40),name:text(250),city:text(100),state:text(100),
    website:z.string().url(),ownership:text(60),exactSourceMarker:text(1000)}).strict();
const schema=z.object({
    schemaVersion:z.literal(1),sourceUrl:z.literal(NMC_PG_SOURCE),sourcePdfSha256:z.literal('2c6365c0166506a2b50f2a0ed7572986d8baa479e1a70276455370fd202003be'),
    academicCycle:z.literal('2026–27'),asOf:z.literal('2026-11-06'),retrievedOn:z.literal('2026-12-27'),
    rowCount:z.literal(10476),reportedSeats:z.literal(68305),institutionCodeCount:z.literal(718),issuerIdentityCount:z.literal(754),
    titleStringCount:z.literal(62),nonstandardCodeRows:z.literal(7),
    institutions:z.array(z.tuple([code,text(400),text(100),owner])).length(754),programmes:z.array(text(200)).length(62),
    courseTypes:z.tuple([courseType,courseType,courseType]),records:z.array(z.tuple([z.number().int().min(1).max(10476),z.number().int().min(8).max(231),
        ordinal(753),ordinal(61),ordinal(2),z.number().int().min(1).max(78)])).length(10476),profileMatches:z.array(identity).length(5),
}).strict();
const pinned='756f663af7098c0b5105b4466e325963e80fa31fa7ce9cd6cf44cf78734798f8';
const profileCounts:Record<string,number>={'TN/008/P/4':27,'UP/048/G/1':27,'MN/003/G/1':25,'ML/001/G/1':15,'PG/UP/06/G/1':11};

/** Source rows are regulator facts, not enrolment, vacancies or canonical course documents. */
export function validateNmcPgMatrix(value:unknown){
    const m=schema.parse(value);
    if(createHash('sha256').update(JSON.stringify(m)).digest('hex')!==pinned)throw new Error('Reviewed NMC PG matrix differs');
    const codes=new Set<string>(),rows=new Set<string>();let total=0,missing=0;
    const counts=new Map<number,number>();
    for(const [index,[serial,,institution,programme,,seats]] of m.records.entries()){
        if(serial!==index+1)throw new Error('NMC PG source serial is missing or duplicated');
        const c=m.institutions[institution][0];
        if(c){const key=c+':'+programme;if(rows.has(key))throw new Error('Duplicate coded NMC programme');rows.add(key);codes.add(c);}
        if(c==='1-New PG Stand'||c==='2-New PG Stand')missing++;
        total+=seats;counts.set(institution,(counts.get(institution)??0)+1);
    }
    if(total!==m.reportedSeats||missing!==m.nonstandardCodeRows||codes.size!==m.institutionCodeCount||
        new Set(m.programmes).size!==m.titleStringCount||new Set(m.institutions.map(r=>JSON.stringify(r))).size!==m.issuerIdentityCount||
        new Set(m.courseTypes).size!==3)throw new Error('NMC PG source totals differ');
    const mappings=new Set<string>();
    for(const p of m.profileMatches){
        if(mappings.has(p.sourceId)||m.institutions[p.sourceInstitutionIndex][0]!==p.code||
            counts.get(p.sourceInstitutionIndex)!==profileCounts[p.code]||
            m.institutions.filter(r=>r[0]===p.code).length!==1||
            !p.exactSourceMarker.includes('('+p.sourceId+'): ')||!p.website.startsWith('https://'))throw new Error('Unreviewed NMC profile crosswalk');
        mappings.add(p.sourceId);
    }
    return m;
}
const reviewed=validateNmcPgMatrix(raw);
export const nmcPgSummary=Object.freeze({rowCount:reviewed.rowCount,reportedSeats:reviewed.reportedSeats,
    institutionCodeCount:reviewed.institutionCodeCount,issuerIdentityCount:reviewed.issuerIdentityCount,titleStringCount:reviewed.titleStringCount,
    nonstandardCodeRows:reviewed.nonstandardCodeRows,asOf:reviewed.asOf,academicCycle:reviewed.academicCycle,retrievedOn:reviewed.retrievedOn});
export const nmcPgStates=[...new Set(reviewed.institutions.map(r=>r[2]))].sort();
export const nmcPgCourseTypes=[...reviewed.courseTypes].sort();
const norm=(s:string)=>s.trim().toLowerCase().replace(/\./g,'').replace(/\s+/g,' ');
const indexed=reviewed.records.map(([serial,page,i,p,t,seats])=>{
    const [collegeCode,institution,state,category]=reviewed.institutions[i];
    const programme=reviewed.programmes[p],type=reviewed.courseTypes[t];
    return {serial,page,collegeCode,institution,state,category,programme,type,seats,sourceInstitutionIndex:i,
        searchable:norm([collegeCode,institution,state,programme].join(' '))};
});
const publicRow=({serial,page,collegeCode,institution,state,category,programme,type,seats}:typeof indexed[number])=>
    ({serial,page,collegeCode,institution,state,category,programme,type,seats});
type Query=Record<string,string|string[]|undefined>;
type Filters={q:string;state:string;type:string;page:number;code:string};
const one=(v:Query[string])=>typeof v==='string'?v:'';
export function parseNmcPgFilters(q:Query):Filters{
    const state=one(q.state),type=one(q.type),page=one(q.page),code=one(q.code);
    const rawQuery=one(q.q),term=rawQuery.length<=160?rawQuery.normalize('NFKC').trim().replace(/\s+/g,' '):'';
    const safeQuery=term.length<=160&&/^[\p{L}\p{N} .&()+/,-]*$/u.test(term)?term:'';
    return {q:safeQuery,state:nmcPgStates.includes(state)?state:'',
        type:nmcPgCourseTypes.some(t=>t===type)?type:'',page:/^\d{1,5}$/.test(page)?Math.max(1,Number(page)):1,
        code:reviewed.institutions.some(r=>r[0]===code)?code:''};
}
export function searchNmcPgMatrix(filters:Filters){
    const words=norm(filters.q).split(' ').filter(Boolean);
    const rows=indexed.filter(r=>(!filters.state||r.state===filters.state)&&(!filters.type||r.type===filters.type)&&
        (!filters.code||r.collegeCode===filters.code)&&words.every(w=>r.searchable.includes(w)));
    const size=24,pageCount=Math.max(1,Math.ceil(rows.length/size)),page=Math.min(pageCount,Math.max(1,filters.page)),start=(page-1)*size;
    return {rows:rows.slice(start,start+size).map(publicRow),total:rows.length,page,pageCount,first:rows.length?start+1:0,last:Math.min(start+size,rows.length)};
}
export function nmcPgPageHref(f:Filters,page=1){
    const p=new URLSearchParams();
    for(const k of ['q','state','type','code'] as const)if(f[k])p.set(k,f[k]);
    if(page>1)p.set('page',String(page));
    return p.size?NMC_PG_ROUTE+'?'+p.toString():NMC_PG_ROUTE;
}
