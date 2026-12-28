import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/gujarat-pg-2026-round1.json';
export const GUJ_PG_R1_PATH='/gujarat-pg-round1-historical-merit';
export const GUJ_PG_R1_SOURCE='https://medadmgujarat.ncode.in/web/PG2026/MDMS/R1/r1_last_merit_0426.pdf';
const quotas=['Government Seats','Institutional Seats','Inservice Seats'] as const;
const categories=['OPEN','EWS','SC','ST','SE'] as const;
const merit=z.string().regex(/^\d+(?:\.\d+)?$/);
const base=z.object({page:z.number().int().min(1).max(46),subject:z.string().min(1),collegeCode:z.string().regex(/^[A-Z]+(?:-MQ|-NQ)?$/)}).strict();
const row=base.extend({rowType:z.literal('College'),governmentMarker:z.boolean(),values:z.array(merit.nullable()).length(15)}).strict();
const pwd=base.extend({rowType:z.literal('PWD'),governmentMarker:z.null(),values:z.array(merit.nullable()).length(15)}).strict();
const disagreement=base.extend({quota:z.enum(quotas),category:z.enum(categories),visible:merit,poppler:merit}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('ACPPGMEC, Government of Gujarat'),cycle:z.literal('2026-27'),round:z.literal(1),dated:z.literal('2026-10-31'),metric:z.literal('Last Merit'),source:z.literal(GUJ_PG_R1_SOURCE),sourceIndex:z.literal('https://medadmgujarat.org/pg/home.aspx'),sha256:z.literal('923e87cc97d603481930b82b8f9c324bd522f0b1ca4d24a7c92409b180060bd9'),pages:z.literal(46),collegeRows:z.literal(689),pwdRows:z.literal(10),meritSlots:z.literal(10335),printedMerit:z.literal(1767),agreedMerit:z.literal(1765),blankMerit:z.literal(8568),pwdValues:z.literal(50),conversionMarkers:z.literal(0),quotas:z.tuple([z.literal('Government Seats'),z.literal('Institutional Seats'),z.literal('Inservice Seats')]),categories:z.tuple([z.literal('OPEN'),z.literal('EWS'),z.literal('SC'),z.literal('ST'),z.literal('SE')]),disagreements:z.array(disagreement).length(2),records:z.array(row).length(689),pwd:z.array(pwd).length(10)}).strict();
export function parseGujPgR1(input:unknown){
 const d=schema.parse(input);
 if(createHash('sha256').update(JSON.stringify(d)).digest('hex')!=='5fa7346c16d1b93a1c76005e65cc59511826b9a07d4c95d873dc9ea882dbc73a')throw new Error('Gujarat PG source changed');
 if(new Set(d.records.map(r=>JSON.stringify([r.subject,r.collegeCode]))).size!==d.collegeRows||d.records.flatMap(r=>r.values).filter(v=>v!==null).length!==d.agreedMerit||d.pwd.flatMap(r=>r.values).filter(v=>v!==null).length!==d.pwdValues)throw new Error('Gujarat count mismatch');
 for(const x of d.disagreements){const r=d.records.find(r=>r.page===x.page&&r.subject===x.subject&&r.collegeCode===x.collegeCode);if(!r||r.values[quotas.indexOf(x.quota)*5+categories.indexOf(x.category)]!==null)throw new Error('Disputed value must be withheld');}
 return d;
}
export const gujPgR1Data=parseGujPgR1(source);
export const GUJ_PG_R1_SUBJECTS=[...new Set(gujPgR1Data.records.map(r=>r.subject))].sort();
export function queryGujPgR1(input:Record<string,string|string[]|undefined>){
 const subject=input.subject??'Anaesthesiology',quota=input.quota??'Government Seats',category=input.category??'OPEN',page=input.page??'1';
 const valid=<T extends string>(v:unknown,l:readonly T[]):v is T=>typeof v==='string'&&l.some(x=>x===v);
 if(!valid(subject,GUJ_PG_R1_SUBJECTS)||!valid(quota,quotas)||!valid(category,categories)||typeof page!=='string'||!/^[1-9]\d{0,2}$/.test(page))return null;
 const index=quotas.indexOf(quota)*5+categories.indexOf(category);
 const all=gujPgR1Data.records.filter(r=>r.subject===subject);
 const matched=all.filter(r=>r.values[index]!==null).map(r=>({collegeCode:r.collegeCode,governmentMarker:r.governmentMarker,page:r.page,merit:r.values[index]!}));
 const disputed=gujPgR1Data.disagreements.filter(x=>x.subject===subject&&x.quota===quota&&x.category===category);
 const size=24,pages=Math.max(1,Math.ceil(matched.length/size)),pageNo=Number(page);
 if(pageNo>pages)return null;
 return {subject,quota,category,rows:matched.slice((pageNo-1)*size,pageNo*size),total:matched.length,institutionRows:all.length,blank:all.length-matched.length-disputed.length,disputed,page:pageNo,pages,quotas,categories};
}
