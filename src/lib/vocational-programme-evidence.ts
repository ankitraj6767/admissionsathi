import 'server-only';
import { matchesReviewedInstitutionIdentity } from './reviewed-institution-identity';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import raw from '../../data/verified/vocational-programme-evidence-2026-27.json';
import r1 from '../../data/verified/nirf-2025-cohort.json';
import r2 from '../../data/verified/nirf-2025-cohort-2.json';
import r3 from '../../data/verified/nirf-2025-cohort-3.json';
import r4 from '../../data/verified/nirf-2025-cohort-4.json';
import r5 from '../../data/verified/nirf-2025-cohort-5.json';
import n1 from '../../data/verified/official-institution-identities-1.json';
import n2 from '../../data/verified/official-institution-identities-2.json';
import n3 from '../../data/verified/official-institution-identities-3.json';
import n4 from '../../data/verified/official-institution-identities-4.json';
import n5 from '../../data/verified/official-institution-identities-5.json';
const text=(n:number)=>z.string().min(1).max(n);
const url=z.string().url().refine(s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port;}catch{return false;}});
const src=z.object({url,sha256:z.string().regex(/^[a-f0-9]{64}$/),method:z.enum(['pdf','html']),pages:z.array(z.number().int().positive()).max(4)}).strict();
const programme=z.object({title:text(200),unit:text(150),award:z.enum(['Diploma','PG Diploma','Certificate','B.Voc','M.Voc']),reportedMode:z.enum(['Part time','Full time','Distance','Regular']).nullable(),duration:text(160).nullable(),admissionCycle:z.enum(['2026–27','January 2026 session (academic year 2025 as printed)']),
    route:text(500),eligibility:text(850),admissionSources:z.array(src).min(1).max(3),curriculum:text(650).nullable(),curriculumSources:z.array(src).max(3),
    reportedIntake:z.number().int().positive().max(500).nullable(),note:text(800).nullable()}).strict();
const fee=z.object({label:text(140),amountINR:z.number().positive().max(10_000_000).refine(n=>Math.abs(n*100-Math.round(n*100))<1e-6),basis:text(300)}).strict();
const schedule=z.object({name:text(180),scope:z.array(text(220)).min(1).max(7),cycle:z.enum(['2026–27','January 2026 session (academic year 2025 as printed)']),source:src,
    fees:z.array(fee).min(1).max(15),note:text(1100)}).strict();
const identity=z.object({sourceId:text(90),name:text(250),city:text(100),state:text(100),ownership:text(50),website:url,exactSourceMarker:text(1000)}).strict();
const schema=z.object({schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-27'),institutions:z.array(z.object({
    programmes:z.array(programme).min(1).max(30),schedules:z.array(schedule).max(12),identity}).strict()).length(5)}).strict();
const pinned='4ca268676d8c50482216e779b9dd1311caf65c12751ce58a124351205f577010';
const expected:Record<string,number>={'issuer-cit-kokrajhar':11,'IR-O-U-0500':10,'IR-O-U-0196':16,'issuer-indira-gandhi-national-tribal-university':6,'IR-O-U-0195':5};
const host=(s:string)=>new URL(s).hostname.replace(/^www\./,'');
export function validateVocationalEvidence(input:unknown){
    const m=schema.parse(input);
    if(createHash('sha256').update(JSON.stringify(m)).digest('hex')!==pinned)throw new Error('Reviewed vocational snapshot differs');
    const known=[...r1.institutions,...r2.institutions,...r3.institutions,...r4.institutions,...r5.institutions,...n1.institutions,...n2.institutions,...n3.institutions,...n4.institutions,...n5.institutions];
    const ids=new Set<string>(),sources=new Map<string,string>();let programmes=0,schedules=0,facts=0;
    for(const g of m.institutions){
        const i=g.identity,matches=known.filter(r=>r.sourceId===i.sourceId);
        const c=matches[0];
        const expectedMarker=c&&('rankingSource' in c?'('+c.sourceId+'): '+c.rankingSource+'.':
            'Official institution identity ('+c.sourceId+'): '+c.governmentSource+'. Campus: '+c.locationSource+'.');
        if(ids.has(i.sourceId)||matches.length!==1||g.programmes.length!==expected[i.sourceId]||i.exactSourceMarker!==expectedMarker||
            i.name!==c.name||i.city!==c.city||i.state!==c.state||i.ownership!==c.ownership||i.website!==c.website)throw new Error('Unreviewed exact vocational institution');
        ids.add(i.sourceId);
        function checkSource(s:z.infer<typeof src>){
            const base=host(i.website),actual=host(s.url);
            if(!(actual===base||actual.endsWith('.'+base))||(s.method==='pdf')!==(s.pages.length>0)||
                new Set(s.pages).size!==s.pages.length||(sources.has(s.url)&&sources.get(s.url)!==s.sha256))throw new Error('Unreviewed issuer or source page');
            sources.set(s.url,s.sha256);
        }
        const titleKeys=new Set<string>();
        for(const p of g.programmes){
            const key=p.title+':'+p.unit;
            if(titleKeys.has(key)||!!p.curriculum!==!!p.curriculumSources.length||
                (p.admissionCycle!=='2026–27'&&p.reportedIntake!==null))throw new Error('Duplicate or unscoped programme source');
            titleKeys.add(key);programmes++;
            [...p.admissionSources,...p.curriculumSources].forEach(checkSource);
        }
        const names=new Set<string>();
        for(const s of g.schedules){
            if(names.has(s.name)||new Set(s.scope).size!==s.scope.length||new Set(s.fees.map(f=>f.label+':'+f.basis)).size!==s.fees.length)throw new Error('Duplicate fee source scope');
            names.add(s.name);checkSource(s.source);schedules++;facts+=s.fees.length;
        }

    }
    if(programmes!==48||schedules!==13||facts!==24||sources.size!==16)throw new Error('Reviewed vocational source counts differ');
    return m;
}
const reviewed=validateVocationalEvidence(raw);
export type VocationalSource=z.infer<typeof src>;
export const VOCATIONAL_REVIEWED_ON=reviewed.retrievedOn;
type College={_id:unknown;name:string;cityName?:string|null;stateName?:string|null;ownership?:string|null;status?:string;isDeleted?:boolean;
    contact?:{website?:string|null}|null;dataSourceNote?:string|null};
export function matchVocationalEvidence(college:College){
    if(!college._id||college.status!=='published'||college.isDeleted!==false||typeof college.dataSourceNote!=='string')return null;
    const matches=reviewed.institutions.filter(({identity:i})=>matchesReviewedInstitutionIdentity(college,i,i.exactSourceMarker));
    return matches.length===1?structuredClone(matches[0]):null;
}
