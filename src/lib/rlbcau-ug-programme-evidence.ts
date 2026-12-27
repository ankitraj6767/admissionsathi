import 'server-only';
import { matchesReviewedInstitutionIdentity } from './reviewed-institution-identity';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import raw from '../../data/verified/rlbcau-ug-programme-evidence-2026-27.json';
import known from '../../data/verified/official-institution-identities-5.json';
import parents from '../../data/verified/rank-neutral-programme-references-7.json';
const text=(max:number)=>z.string().min(1).max(max);
const url=z.string().url().refine(s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&!u.search;}catch{return false;}});
const source=z.object({url,sha256:z.string().regex(/^[a-f0-9]{64}$/),method:z.enum(['html','pdf']),pages:z.array(z.number().int().positive()).max(4)}).strict();
const programme=z.object({catalogueProgrammeName:text(200),title:text(200),unit:text(150),duration:text(160),admissionCycle:z.literal('2026–27'),route:text(500),eligibility:text(850),admissionSources:z.array(source).min(1).max(3),curriculum:text(650),curriculumSources:z.array(source).min(1).max(3),note:text(800)}).strict();
const identity=z.object({sourceId:text(90),name:text(250),city:text(100),state:text(100),website:url,ownership:text(50),exactSourceMarker:text(1000)}).strict();
const schema=z.object({schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-27'),identity,programmes:z.array(programme).length(3)}).strict();
const pinned='1979e2d5ea3700e0e8cca8985770757063e7892100872ed0819bebc9836b2bf5';
const sourceId='issuer-rani-lakshmi-bai-central-agricultural-university';
const allowed=new Set([
 'https://rlbcau.ac.in/admission/academic-programmes/',
 'https://icar.org.in/sites/default/files/Circulars/CUET%20%28ICAR-UG%29%202026_IB_20260114.pdf',
 'https://rlbcau.ac.in/wp-content/uploads/2024/11/syllabusug.pdf',
]);
export function validateRlbcauUgEvidence(input:unknown){
 const m=schema.parse(input);
 if(createHash('sha256').update(JSON.stringify(m)).digest('hex')!==pinned)throw new Error('Reviewed RLBCAU snapshot differs');
 const i=m.identity,id=known.institutions.filter(x=>x.sourceId===sourceId),p=parents.institutions.filter(x=>x.sourceId===sourceId);
 if(id.length!==1||p.length!==1||i.sourceId!==sourceId||i.name!==id[0].name||i.city!==id[0].city||i.state!==id[0].state||i.website!==id[0].website||i.ownership!==id[0].ownership||
  i.exactSourceMarker!=='Official institution identity ('+sourceId+'): '+id[0].governmentSource+'. Campus: '+id[0].locationSource+'. Rank and other metrics not verified.'||
  p[0].name!==i.name||p[0].city!==i.city||p[0].state!==i.state||p[0].officialWebsite!==i.website)throw new Error('Unreviewed exact RLBCAU profile');
 const titles=new Set(p[0].programmes.map(x=>x.programmeName)),seen=new Set<string>(),sources=new Map<string,string>();
 for(const row of m.programmes){
  if(!titles.has(row.catalogueProgrammeName)||row.title!==row.catalogueProgrammeName||seen.has(row.title))throw new Error('Unreviewed or duplicate source programme');
  seen.add(row.title);
  for(const s of [...row.admissionSources,...row.curriculumSources]){
   if(!allowed.has(s.url)||(s.method==='pdf')!==(s.pages.length>0)||new Set(s.pages).size!==s.pages.length||(sources.has(s.url)&&sources.get(s.url)!==s.sha256))throw new Error('Unreviewed issuer or source page');
   sources.set(s.url,s.sha256);
  }
 }
 if(seen.size!==titles.size||sources.size!==allowed.size)throw new Error('Incomplete reviewed source snapshot');
 return m;
}
const reviewed=validateRlbcauUgEvidence(raw);
export const RLBCAU_UG_REVIEWED_ON=reviewed.retrievedOn;
export type RlbcauUgSource=z.infer<typeof source>;
type College={_id:unknown;name:string;cityName?:string|null;stateName?:string|null;ownership?:string|null;status?:string;isDeleted?:boolean;contact?:{website?:string|null}|null;dataSourceNote?:string|null};
/** Source-only; no active canonical course/college relation is asserted. Exact entire rank-neutral importer note is mandatory. */
export function matchRlbcauUgEvidence(college:College){
 const i=reviewed.identity;
 if(!college._id||college.status!=='published'||college.isDeleted!==false||college.dataSourceNote!==i.exactSourceMarker||!matchesReviewedInstitutionIdentity(college,i,i.exactSourceMarker))return null;
 return structuredClone(reviewed);
}
