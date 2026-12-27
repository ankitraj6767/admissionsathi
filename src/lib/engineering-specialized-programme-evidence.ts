import 'server-only';
import { matchesReviewedInstitutionIdentity } from './reviewed-institution-identity';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import raw from '../../data/verified/engineering-specialized-programme-evidence-2026-27.json';
import r1 from '../../data/verified/nirf-2025-cohort.json';
import r2 from '../../data/verified/nirf-2025-cohort-2.json';
import r3 from '../../data/verified/nirf-2025-cohort-3.json';
import r4 from '../../data/verified/nirf-2025-cohort-4.json';
import r5 from '../../data/verified/nirf-2025-cohort-5.json';
import parents3 from '../../data/verified/programmes-3.json';
const parents=parents3.institutions;
const text=(n:number)=>z.string().min(1).max(n);
const url=z.string().url().refine(s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port;}catch{return false;}});
const src=z.object({url,sha256:z.string().regex(/^[a-f0-9]{64}$/),method:z.enum(['pdf','html']),pages:z.array(z.number().int().positive()).max(4)}).strict();
const programme=z.object({catalogueProgrammeName:text(200),title:text(200),unit:text(150),duration:text(160).nullable(),admissionCycle:z.enum(['2026–27','2027–28']),
    route:text(500),eligibility:text(850),admissionSources:z.array(src).min(1).max(3),curriculum:text(650).nullable(),curriculumSources:z.array(src).max(3),
    reportedIntake:z.number().int().positive().max(500).nullable(),note:text(800).nullable()}).strict();
const fee=z.object({label:text(140),amount:z.number().positive().max(10_000_000).refine(n=>Math.abs(n*100-Math.round(n*100))<1e-6),currency:z.enum(['INR','USD']),basis:text(300)}).strict();
const schedule=z.object({name:text(180),catalogueProgrammeNames:z.array(text(200)).min(1).max(4),scope:text(300),cycle:z.literal('2026–27'),source:src,
    fees:z.array(fee).min(1).max(15),note:text(1100)}).strict();
const feeReference=z.object({name:text(180),catalogueProgrammeNames:z.array(text(200)).min(1).max(4),scope:text(300),source:src,note:text(1100)}).strict();
const identity=z.object({sourceId:text(90),name:text(250),city:text(100),state:text(100),ownership:text(50),website:url,exactSourceMarker:text(1000)}).strict();
const schema=z.object({schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-27'),institutions:z.array(z.object({
    programmes:z.array(programme).min(1).max(30),schedules:z.array(schedule).max(12),feeReferences:z.array(feeReference).max(4),identity}).strict()).length(2)}).strict();
const pinned='a783ee3710ae9d56bb0ffe4786d5cb94e2ab84f8286d89f9815f0f52e2ea25cd';
const expected:Record<string,number>={'IR-E-U-0013':2,'IR-A-C-43708':2};
const host=(s:string)=>new URL(s).hostname.replace(/^www\./,'');
export function validateEngineeringSpecializedEvidence(input:unknown){
    const m=schema.parse(input);
    if(createHash('sha256').update(JSON.stringify(m)).digest('hex')!==pinned)throw new Error('Reviewed specialized engineering snapshot differs');
    const known=[...r1.institutions,...r2.institutions,...r3.institutions,...r4.institutions,...r5.institutions];
    const ids=new Set<string>(),sources=new Map<string,string>();let programmes=0,schedules=0,facts=0,references=0;
    for(const g of m.institutions){
        const i=g.identity,matches=known.filter(r=>r.sourceId===i.sourceId);
        const c=matches[0];
        const expectedMarker=c&&'('+c.sourceId+'): '+c.rankingSource+'.';
        if(ids.has(i.sourceId)||matches.length!==1||g.programmes.length!==expected[i.sourceId]||i.exactSourceMarker!==expectedMarker||
            i.name!==c.name||i.city!==c.city||i.state!==c.state||i.ownership!==c.ownership||i.website!==c.website)throw new Error('Unreviewed exact specialized engineering institution');
        ids.add(i.sourceId);
        function checkSource(s:z.infer<typeof src>){
            const base=host(i.website),actual=host(s.url);
            // Exact issuer documents only. CET Mechanical and Civil subdomains share the reviewed cet.ac.in base.
            const sharedIssuer=(i.sourceId==='IR-E-U-0013'&&['https://josaa.admissions.nic.in/applicant/seatmatrix/InstProfile.aspx?instcd=107','https://cdnbbsr.s3waas.gov.in/s313111c20aee51aeb480ecbd988cd8cc9/uploads/2026/06/20260601632081678.pdf'].includes(s.url))||(i.sourceId==='IR-A-C-43708'&&s.url==='https://cee.kerala.gov.in/keam2026/pdf/Prospectus.pdf');
            if(!(actual===base||actual.endsWith('.'+base)||sharedIssuer)||(s.method==='pdf')!==(s.pages.length>0)||
                new Set(s.pages).size!==s.pages.length||(sources.has(s.url)&&sources.get(s.url)!==s.sha256))throw new Error('Unreviewed issuer or source page');
            sources.set(s.url,s.sha256);
        }
        const parent=parents.filter(p=>p.sourceId===i.sourceId&&p.name===i.name&&p.city===i.city&&p.state===i.state&&p.officialWebsite===i.website);
        if(parent.length!==1)throw new Error('Unreviewed catalogue programme institution');
        const namesInParent=new Set(parent[0].programmes.map(p=>p.programmeName));
        const titleKeys=new Set<string>();
        for(const p of g.programmes){
            const key=p.title+':'+p.unit;
            if(!namesInParent.has(p.catalogueProgrammeName)||titleKeys.has(key)||!!p.curriculum!==!!p.curriculumSources.length||
                (p.admissionCycle!=='2026–27'&&p.reportedIntake!==null))throw new Error('Duplicate or unscoped programme source');
            titleKeys.add(key);programmes++;
            [...p.admissionSources,...p.curriculumSources].forEach(checkSource);
        }
        if(new Set(g.programmes.map(p=>p.catalogueProgrammeName)).size!==expected[i.sourceId]||g.programmes.some(p=>!p.catalogueProgrammeName.startsWith('B.Tech')&&!p.catalogueProgrammeName.startsWith('B. Tech')))throw new Error('Missing exact reviewed engineering-only mapping');
        const names=new Set<string>();
        for(const s of g.schedules){
            if(names.has(s.name)||s.catalogueProgrammeNames.some(n=>!namesInParent.has(n))||new Set(s.catalogueProgrammeNames).size!==s.catalogueProgrammeNames.length||new Set(s.fees.map(f=>f.label+':'+f.basis)).size!==s.fees.length)throw new Error('Duplicate fee source scope');
            names.add(s.name);checkSource(s.source);schedules++;facts+=s.fees.length;
        }
        for(const r of g.feeReferences){
            if(names.has(r.name)||r.catalogueProgrammeNames.some(n=>!namesInParent.has(n))||new Set(r.catalogueProgrammeNames).size!==r.catalogueProgrammeNames.length)throw new Error('Unreviewed fee reference');
            names.add(r.name);checkSource(r.source);references++;
        }

    }
    if(programmes!==4||schedules!==0||facts!==0||references!==1||sources.size!==13)throw new Error('Reviewed specialized engineering source counts differ');
    return m;
}
const reviewed=validateEngineeringSpecializedEvidence(raw);
export type EngineeringSpecializedSource=z.infer<typeof src>;
export const ENGINEERING_SPECIALIZED_REVIEWED_ON=reviewed.retrievedOn;
type College={_id:unknown;name:string;slug?:string;cityName?:string|null;stateName?:string|null;ownership?:string|null;status?:string;isDeleted?:boolean;
    contact?:{website?:string|null}|null;dataSourceNote?:string|null};
export function matchEngineeringSpecializedEvidence(college:College){
    if(!college._id||college.status!=='published'||college.isDeleted!==false||typeof college.dataSourceNote!=='string')return null;
    const matches=reviewed.institutions.filter(({identity:i})=>matchesReviewedInstitutionIdentity(college,i,i.exactSourceMarker));
    return matches.length===1?structuredClone(matches[0]):null;
}

type Relation={_id?:unknown;college:unknown;collegeName?:string;collegeSlug?:string;courseName?:string;status?:string;provenance?:{sourceId?:string;programmeSourceUrl?:string;admissionsUrl?:string;retrievedOn?:string}|null};
/** Optional active-relation gate; not a database importer. Source-only profile evidence can be shown separately without asserting active status. */
export function matchEngineeringSpecializedRelationEvidence(college:College,relation:Relation){
    const g=matchEngineeringSpecializedEvidence(college);
    if(!g||!college.slug||!relation._id||!relation.college||String(relation.college)!==String(college._id)||relation.collegeName!==college.name||relation.collegeSlug!==college.slug||relation.status!=='active')return null;
    const p=parents.find(i=>i.sourceId===g.identity.sourceId)?.programmes.filter(p=>p.programmeName===relation.courseName);
    if(p?.length!==1||!g.programmes.some(x=>x.catalogueProgrammeName===relation.courseName)||relation.provenance?.sourceId!==g.identity.sourceId||relation.provenance.programmeSourceUrl!==p[0].programmeSourceUrl||relation.provenance.admissionsUrl!==p[0].admissionsUrl||relation.provenance.retrievedOn!==p[0].retrievedOn)return null;
    return {...g,programmes:g.programmes.filter(x=>x.catalogueProgrammeName===relation.courseName),schedules:g.schedules.filter(x=>x.catalogueProgrammeNames.includes(p[0].programmeName)),feeReferences:g.feeReferences.filter(x=>x.catalogueProgrammeNames.includes(p[0].programmeName))};
}
