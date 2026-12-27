import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/bihar-ugmac-2026-round1-ranks.json';
import {BIHAR_UGMAC_SOURCE,BIHAR_UGMAC_PORTAL,BIHAR_UGMAC_COURSES,BIHAR_UGMAC_SEAT_TYPES,BIHAR_UGMAC_CATEGORIES} from './bihar-ugmac-rank-filters';
const air=z.number().int().min(1).max(3000000);
const row=z.object({id:z.string(),institute:z.string().min(1).max(500),course:z.enum(BIHAR_UGMAC_COURSES),seatType:z.enum(BIHAR_UGMAC_SEAT_TYPES),category:z.enum(BIHAR_UGMAC_CATEGORIES),openingAir:air,closingAir:air,page:z.number().int().min(1).max(5),row:z.number().int().min(1).max(57)}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Bihar Combined Entrance Competitive Examination Board'),exam:z.literal('UGMAC-2026'),round:z.literal('First Round'),reviewedOn:z.literal('2026-12-28'),source:z.literal(BIHAR_UGMAC_SOURCE),portal:z.literal(BIHAR_UGMAC_PORTAL),sourceSha256:z.literal('33ef1e2a664946186f1f7d8adbf6bce307615d8e28ae482bd49fb19d832858a1'),sourcePages:z.literal(5),sourceRows:z.literal(225),courseRows:z.object({'M.B.B.S.':z.literal(180),'B.D.S.':z.literal(15),'B.V.Sc. & A.H.':z.literal(21),'B.F.Sc.':z.literal(6),'B.F.Sc.(Self Finance)':z.literal(3)}).strict(),includedRows:z.literal(195),excludedOtherCourseRows:z.literal(30),institutionLabels:z.literal(30),records:z.array(row).length(195)}).strict();
const PAGE_ROWS=[57,56,55,52,5];
export function parseBiharUgmacRanks(input:unknown){
 const d=schema.parse(input),ids=new Set<string>(),keys=new Set<string>();
 for(const r of d.records){
  const key=JSON.stringify([r.institute,r.course,r.seatType,r.category]);
  if(r.id!==[r.page,r.row].join(':')||r.row>PAGE_ROWS[r.page-1]||r.openingAir>r.closingAir||ids.has(r.id)||keys.has(key))throw new Error('Invalid Bihar UGMAC historical source row');
  ids.add(r.id);keys.add(key);
 }
 const digest=createHash('sha256').update(JSON.stringify(d.records.map(r=>[r.id,r.institute,r.course,r.seatType,r.category,r.openingAir,r.closingAir,r.page,r.row]))).digest('hex');
 if(digest!=='3d28545798d9d500034f09bfe8426f9dedfc32f4de5b8c13bb5dead6a363774c')throw new Error('Bihar UGMAC evidence changed');
 return d;
}
export const biharUgmacData=parseBiharUgmacRanks(source);
