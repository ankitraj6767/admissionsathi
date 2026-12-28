import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/gujarat-mds-2026-round4.json';
export const GUJ_MDS_R4_PATH='/gujarat-mds-round4-historical-merit';
export const GUJ_MDS_R4_SOURCE='https://medadmgujarat.ncode.in/web/PG2026/MDS/R4/r4_last_merit.pdf';
const quotas=['Government Seats','Institutional Seats','Inservice Seats'] as const;
const categories=['OPEN','EWS','SC','ST','SE'] as const;
const merit=z.string().regex(/^\d+(?:\.\d+)?$/);
const row=z.object({page:z.number().int().min(1).max(9),subject:z.string().min(1),collegeCode:z.string().regex(/^[A-Z]+(?:-MQ|-NQ)?$/),rowType:z.literal('College'),governmentMarker:z.boolean(),values:z.array(merit.nullable()).length(15)}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('ACPPGMEC, Government of Gujarat'),cycle:z.literal('2026-27'),round:z.literal(4),dated:z.literal('2026-11-20'),metric:z.literal('Last Merit'),source:z.literal(GUJ_MDS_R4_SOURCE),sourceIndex:z.literal('https://medadmgujarat.org/pg/MDShome.aspx'),sha256:z.literal('9926687dc98b8aeb8ed257a4825f6881f9f1091d54129f196dbd047186ee37dd'),pages:z.literal(9),collegeRows:z.literal(123),meritSlots:z.literal(1845),printedCells:z.literal(248),meritValues:z.literal(202),blankCells:z.literal(1597),conversionMarkers:z.literal(46),quotas:z.tuple([z.literal('Government Seats'),z.literal('Institutional Seats'),z.literal('Inservice Seats')]),categories:z.tuple([z.literal('OPEN'),z.literal('EWS'),z.literal('SC'),z.literal('ST'),z.literal('SE')]),records:z.array(row).length(123)}).strict();
export function parseGujMdsR4(input:unknown){
 const d=schema.parse(input);
 if(createHash('sha256').update(JSON.stringify(d)).digest('hex')!=='e2c96efb6cb0da93d59c0284556f6b6b7570c8262d1d5aeb359abce4f2545fa0')throw new Error('Gujarat MDS source changed');
 const all=d.records.flatMap(r=>r.values);
 if(new Set(d.records.map(r=>JSON.stringify([r.subject,r.collegeCode]))).size!==d.collegeRows||all.filter(v=>v===null).length!==d.blankCells||all.filter(v=>v==='99999').length!==d.conversionMarkers||all.filter(v=>v!==null&&v!=='99999').length!==d.meritValues)throw new Error('Gujarat MDS count mismatch');
 return d;
}
export const gujMdsR4Data=parseGujMdsR4(source);
export const GUJ_MDS_R4_SUBJECTS=[...new Set(gujMdsR4Data.records.map(r=>r.subject))].sort();
export function queryGujMdsR4(input:Record<string,string|string[]|undefined>){
 const subject=input.subject??'Conservative Dentistry',quota=input.quota??'Government Seats',category=input.category??'OPEN',page=input.page??'1';
 const valid=<T extends string>(v:unknown,l:readonly T[]):v is T=>typeof v==='string'&&l.some(x=>x===v);
 if(!valid(subject,GUJ_MDS_R4_SUBJECTS)||!valid(quota,quotas)||!valid(category,categories)||typeof page!=='string'||!/^[1-9]\d{0,2}$/.test(page))return null;
 const index=quotas.indexOf(quota)*5+categories.indexOf(category);
 const all=gujMdsR4Data.records.filter(r=>r.subject===subject);
 const matched=all.filter(r=>r.values[index]!==null&&r.values[index]!=='99999').map(r=>({collegeCode:r.collegeCode,governmentMarker:r.governmentMarker,page:r.page,merit:r.values[index]!}));
 const conversions=all.filter(r=>r.values[index]==='99999').map(r=>({collegeCode:r.collegeCode,governmentMarker:r.governmentMarker,page:r.page}));
 const size=24,pages=Math.max(1,Math.ceil(matched.length/size)),pageNo=Number(page);
 if(pageNo>pages)return null;
 return {subject,quota,category,rows:matched.slice((pageNo-1)*size,pageNo*size),total:matched.length,institutionRows:all.length,blank:all.length-matched.length-conversions.length,conversions,page:pageNo,pages,quotas,categories};
}
