import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/gujarat-pg-2026-round2.json';
export const GUJ_PG_R2_PATH='/gujarat-pg-round2-historical-merit';
export const GUJ_PG_R2_SOURCE='https://medadmgujarat.ncode.in/web/PG2026/MDMS/R2/r2_last_merit_0548.pdf';
const quotas=['Government Seats','Institutional Seats','Inservice Seats'] as const;
const categories=['OPEN','EWS','SC','ST','SE'] as const;
const merit=z.string().regex(/^\d+(?:\.\d+)?$/);
const base=z.object({page:z.number().int().min(1).max(50),subject:z.string().min(1),collegeCode:z.string().regex(/^[A-Z]+(?:-MQ|-NQ)?$/)}).strict();
const row=base.extend({rowType:z.literal('College'),governmentMarker:z.boolean(),values:z.array(merit.nullable()).length(15)}).strict();
const pwd=base.extend({rowType:z.literal('PWD'),governmentMarker:z.null(),values:z.array(merit.nullable()).length(15)}).strict();
const disagreement=base.extend({quota:z.enum(quotas),category:z.enum(categories),visible:merit,poppler:merit}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('ACPPGMEC, Government of Gujarat'),cycle:z.literal('2026-27'),round:z.literal(2),dated:z.literal('2026-11-24'),metric:z.literal('Last Merit'),source:z.literal(GUJ_PG_R2_SOURCE),sourceIndex:z.literal('https://medadmgujarat.org/pg/home.aspx'),sha256:z.literal('6ee15ba0a57a7d18e220138035f18db55f7a16cbef6244bf7d19d86e9028310b'),pages:z.literal(50),collegeRows:z.literal(761),pwdRows:z.literal(11),meritSlots:z.literal(11415),printedMerit:z.literal(1936),agreedMerit:z.literal(1931),blankMerit:z.literal(9479),pwdValues:z.literal(55),conversionMarkers:z.literal(0),quotas:z.tuple([z.literal('Government Seats'),z.literal('Institutional Seats'),z.literal('Inservice Seats')]),categories:z.tuple([z.literal('OPEN'),z.literal('EWS'),z.literal('SC'),z.literal('ST'),z.literal('SE')]),disagreements:z.array(disagreement).length(5),records:z.array(row).length(761),pwd:z.array(pwd).length(11)}).strict();
export function parseGujPgR2(input:unknown){
 const d=schema.parse(input);
 if(createHash('sha256').update(JSON.stringify(d)).digest('hex')!=='3cf0f1e93f5f7dfcaf693aca0335be67e03533dbdc2ea350239fbd8f8e4920a8')throw new Error('Gujarat PG source changed');
 if(new Set(d.records.map(r=>JSON.stringify([r.subject,r.collegeCode]))).size!==d.collegeRows||d.records.flatMap(r=>r.values).filter(v=>v!==null).length!==d.agreedMerit||d.pwd.flatMap(r=>r.values).filter(v=>v!==null).length!==d.pwdValues)throw new Error('Gujarat count mismatch');
 for(const x of d.disagreements){const r=d.records.find(r=>r.page===x.page&&r.subject===x.subject&&r.collegeCode===x.collegeCode);if(!r||r.values[quotas.indexOf(x.quota)*5+categories.indexOf(x.category)]!==null)throw new Error('Disputed value must be withheld');}
 return d;
}
export const gujPgR2Data=parseGujPgR2(source);
export const GUJ_PG_R2_SUBJECTS=[...new Set(gujPgR2Data.records.map(r=>r.subject))].sort();
export function queryGujPgR2(input:Record<string,string|string[]|undefined>){
 const subject=input.subject??'Anaesthesiology',quota=input.quota??'Government Seats',category=input.category??'OPEN',page=input.page??'1';
 const valid=<T extends string>(v:unknown,l:readonly T[]):v is T=>typeof v==='string'&&l.some(x=>x===v);
 if(!valid(subject,GUJ_PG_R2_SUBJECTS)||!valid(quota,quotas)||!valid(category,categories)||typeof page!=='string'||!/^[1-9]\d{0,2}$/.test(page))return null;
 const index=quotas.indexOf(quota)*5+categories.indexOf(category);
 const all=gujPgR2Data.records.filter(r=>r.subject===subject);
 const matched=all.filter(r=>r.values[index]!==null).map(r=>({collegeCode:r.collegeCode,governmentMarker:r.governmentMarker,page:r.page,merit:r.values[index]!}));
 const disputed=gujPgR2Data.disagreements.filter(x=>x.subject===subject&&x.quota===quota&&x.category===category);
 const size=24,pages=Math.max(1,Math.ceil(matched.length/size)),pageNo=Number(page);
 if(pageNo>pages)return null;
 return {subject,quota,category,rows:matched.slice((pageNo-1)*size,pageNo*size),total:matched.length,institutionRows:all.length,blank:all.length-matched.length-disputed.length,disputed,page:pageNo,pages,quotas,categories};
}
