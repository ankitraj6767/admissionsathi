import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/bihar-ugmac-2026-round2-ranks.json';
export const BIHAR_UGMAC_R2_PATH='/bihar-ugmac-round2-historical-ranks';
export const BIHAR_UGMAC_R2_SOURCE='https://bceceboard.bihar.gov.in/pdf_Web/UGMAC26_OCR_R2.pdf';
export const BIHAR_UGMAC_R2_PORTAL='https://www.bceceboard.bihar.gov.in/';
export const BIHAR_UGMAC_R2_COURSES=['M.B.B.S.','B.D.S.'] as const;
export const BIHAR_UGMAC_R2_SEAT_TYPES=['General','Female'] as const;
export const BIHAR_UGMAC_R2_CATEGORIES=['UR','SC','EWS','EBC','BC','ST','RCG','DQ','NRI','MM','SM'] as const;
export type BiharUgmacR2Filter={course:typeof BIHAR_UGMAC_R2_COURSES[number];seatType:typeof BIHAR_UGMAC_R2_SEAT_TYPES[number];category:typeof BIHAR_UGMAC_R2_CATEGORIES[number]};
export const BIHAR_UGMAC_R2_DEFAULT:BiharUgmacR2Filter={course:'M.B.B.S.',seatType:'General',category:'UR'};
const rank=z.number().int().min(1).max(3000000);
const row=z.object({id:z.string(),institute:z.string().min(1).max(500),course:z.enum(BIHAR_UGMAC_R2_COURSES),seatType:z.enum(BIHAR_UGMAC_R2_SEAT_TYPES),category:z.enum(BIHAR_UGMAC_R2_CATEGORIES),openingNeetRank:rank,closingNeetRank:rank,page:z.number().int().min(1).max(6),row:z.number().int().min(1).max(52)}).strict();
export type BiharUgmacR2Row=z.infer<typeof row>;
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Bihar Combined Entrance Competitive Examination Board'),exam:z.literal('UGMAC-2026'),round:z.literal('Round 2'),reviewedOn:z.literal('2026-12-28'),source:z.literal(BIHAR_UGMAC_R2_SOURCE),portal:z.literal(BIHAR_UGMAC_R2_PORTAL),sourceSha256:z.literal('cc5fb179f028d653a99f5ef32c8193044f4de1830da55093bf8d46693dc11265'),metric:z.literal('NEET rank (source columns)'),sourcePages:z.literal(6),sourceRows:z.literal(244),courseRows:z.object({'M.B.B.S.':z.literal(201),'B.D.S.':z.literal(15),'B.V.Sc. & A.H.':z.literal(19),'B.F.Sc.':z.literal(6),'B.F.Sc.(Self Finance)':z.literal(3)}).strict(),includedRows:z.literal(216),excludedOtherCourseRows:z.literal(28),institutionLabels:z.literal(35),records:z.array(row).length(216)}).strict();
const PAGE_ROWS=[49,52,50,42,42,9];
export function parseBiharUgmacR2Ranks(input:unknown){
 const d=schema.parse(input),ids=new Set<string>(),keys=new Set<string>();
 for(const r of d.records){
  const key=JSON.stringify([r.institute,r.course,r.seatType,r.category]);
  if(r.id!==[r.page,r.row].join(':')||r.row>PAGE_ROWS[r.page-1]||r.openingNeetRank>r.closingNeetRank||ids.has(r.id)||keys.has(key))throw new Error('Invalid Bihar UGMAC Round 2 source row');
  ids.add(r.id);keys.add(key);
 }
 const digest=createHash('sha256').update(JSON.stringify(d.records.map(r=>[r.id,r.institute,r.course,r.seatType,r.category,r.openingNeetRank,r.closingNeetRank,r.page,r.row]))).digest('hex');
 if(digest!=='995898148d66aaa47870825197a3c4780e183507dfb7480aa59b5deb37c308a9')throw new Error('Bihar UGMAC Round 2 evidence changed');
 return d;
}
export const biharUgmacR2Data=parseBiharUgmacR2Ranks(source);
export function parseBiharUgmacR2Filters(input:Record<string,string|string[]|undefined>){
 const course=input.course??BIHAR_UGMAC_R2_DEFAULT.course,seatType=input.seatType??BIHAR_UGMAC_R2_DEFAULT.seatType,category=input.category??BIHAR_UGMAC_R2_DEFAULT.category,page=input.page??'1';
 const valid=<T extends string>(v:unknown,list:readonly T[]):v is T=>typeof v==='string'&&list.some(x=>x===v);
 if(!valid(course,BIHAR_UGMAC_R2_COURSES)||!valid(seatType,BIHAR_UGMAC_R2_SEAT_TYPES)||!valid(category,BIHAR_UGMAC_R2_CATEGORIES)||typeof page!=='string'||!/^([1-9]\d{0,3})$/.test(page))return null;
 return {course,seatType,category,page:Number(page)};
}
export function queryBiharUgmacR2Rows(rows:readonly BiharUgmacR2Row[],f:BiharUgmacR2Filter,page:number){
 const matched=rows.filter(r=>r.course===f.course&&r.seatType===f.seatType&&r.category===f.category).sort((a,b)=>a.institute.localeCompare(b.institute));
 const pageCount=Math.max(1,Math.ceil(matched.length/24)),current=Math.max(1,Math.min(pageCount,page));
 return {rows:matched.slice((current-1)*24,current*24),total:matched.length,page:current,pageCount};
}
export function biharUgmacR2Href(f:BiharUgmacR2Filter,page:number){
 return BIHAR_UGMAC_R2_PATH+'?'+new URLSearchParams({course:f.course,seatType:f.seatType,category:f.category,page:String(page)}).toString();
}
