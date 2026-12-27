import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/bihar-ugmac-2026-round3-ranks.json';
export const BIHAR_UGMAC_R3_PATH='/bihar-ugmac-round3-historical-ranks';
export const BIHAR_UGMAC_R3_SOURCE='https://bceceboard.bihar.gov.in/pdf_Web/UGMAC26_OCR_R3.pdf';
export const BIHAR_UGMAC_R3_PORTAL='https://www.bceceboard.bihar.gov.in/';
export const BIHAR_UGMAC_R3_COURSES=['M.B.B.S.','B.D.S.'] as const;
export const BIHAR_UGMAC_R3_SEAT_TYPES=['General','Female'] as const;
export const BIHAR_UGMAC_R3_CATEGORIES=['UR','SC','EWS','EBC','BC','ST','RCG','DQ','NRI','MM','SM'] as const;
export type BiharUgmacR3Filter={course:typeof BIHAR_UGMAC_R3_COURSES[number];seatType:typeof BIHAR_UGMAC_R3_SEAT_TYPES[number];category:typeof BIHAR_UGMAC_R3_CATEGORIES[number]};
export const BIHAR_UGMAC_R3_DEFAULT:BiharUgmacR3Filter={course:'M.B.B.S.',seatType:'General',category:'UR'};
const rank=z.number().int().min(1).max(3000000);
const row=z.object({id:z.string(),institute:z.string().min(1).max(500),course:z.enum(BIHAR_UGMAC_R3_COURSES),seatType:z.enum(BIHAR_UGMAC_R3_SEAT_TYPES),category:z.enum(BIHAR_UGMAC_R3_CATEGORIES),openingNeetRank:rank,closingNeetRank:rank,page:z.number().int().min(1).max(4),row:z.number().int().min(1).max(61)}).strict();
export type BiharUgmacR3Row=z.infer<typeof row>;
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Bihar Combined Entrance Competitive Examination Board'),exam:z.literal('UGMAC-2026'),round:z.literal('Round 3'),reviewedOn:z.literal('2026-12-28'),source:z.literal(BIHAR_UGMAC_R3_SOURCE),portal:z.literal(BIHAR_UGMAC_R3_PORTAL),sourceSha256:z.literal('694b5afeaad400151d7ef290e97674521f35b891b33b7a408bd732bae2d9a067'),metric:z.literal('NEET rank (source columns)'),sourcePages:z.literal(4),sourceRows:z.literal(232),courseRows:z.object({'M.B.B.S.':z.literal(190),'B.D.S.':z.literal(15),'B.V.Sc. & A.H.':z.literal(18),'B.F.Sc.':z.literal(6),'B.F.Sc.(Self Finance)':z.literal(3)}).strict(),includedRows:z.literal(205),excludedOtherCourseRows:z.literal(27),institutionLabels:z.literal(35),records:z.array(row).length(205)}).strict();
const PAGE_ROWS=[61,60,59,52];
export function parseBiharUgmacR3Ranks(input:unknown){
 const d=schema.parse(input),ids=new Set<string>(),keys=new Set<string>();
 for(const r of d.records){
  const key=JSON.stringify([r.institute,r.course,r.seatType,r.category]);
  if(r.id!==[r.page,r.row].join(':')||r.row>PAGE_ROWS[r.page-1]||r.openingNeetRank>r.closingNeetRank||ids.has(r.id)||keys.has(key))throw new Error('Invalid Bihar UGMAC Round 3 source row');
  ids.add(r.id);keys.add(key);
 }
 const digest=createHash('sha256').update(JSON.stringify(d.records.map(r=>[r.id,r.institute,r.course,r.seatType,r.category,r.openingNeetRank,r.closingNeetRank,r.page,r.row]))).digest('hex');
 if(digest!=='a7a007f423beebecc7543e41ad37a604ff6bf0c80c6f0771a0cb090310cafb5f')throw new Error('Bihar UGMAC Round 3 evidence changed');
 return d;
}
export const biharUgmacR3Data=parseBiharUgmacR3Ranks(source);
export function parseBiharUgmacR3Filters(input:Record<string,string|string[]|undefined>){
 const course=input.course??BIHAR_UGMAC_R3_DEFAULT.course,seatType=input.seatType??BIHAR_UGMAC_R3_DEFAULT.seatType,category=input.category??BIHAR_UGMAC_R3_DEFAULT.category,page=input.page??'1';
 const valid=<T extends string>(v:unknown,list:readonly T[]):v is T=>typeof v==='string'&&list.some(x=>x===v);
 if(!valid(course,BIHAR_UGMAC_R3_COURSES)||!valid(seatType,BIHAR_UGMAC_R3_SEAT_TYPES)||!valid(category,BIHAR_UGMAC_R3_CATEGORIES)||typeof page!=='string'||!/^([1-9]\d{0,3})$/.test(page))return null;
 return {course,seatType,category,page:Number(page)};
}
export function queryBiharUgmacR3Rows(rows:readonly BiharUgmacR3Row[],f:BiharUgmacR3Filter,page:number){
 const matched=rows.filter(r=>r.course===f.course&&r.seatType===f.seatType&&r.category===f.category).sort((a,b)=>a.institute.localeCompare(b.institute));
 const pageCount=Math.max(1,Math.ceil(matched.length/24)),current=Math.max(1,Math.min(pageCount,page));
 return {rows:matched.slice((current-1)*24,current*24),total:matched.length,page:current,pageCount};
}
export function biharUgmacR3Href(f:BiharUgmacR3Filter,page:number){
 return BIHAR_UGMAC_R3_PATH+'?'+new URLSearchParams({course:f.course,seatType:f.seatType,category:f.category,page:String(page)}).toString();
}
