import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/bihar-pgmac-2026-round2-ranks.json';
export const BIHAR_PGMAC_R2_PATH='/bihar-pgmac-round2-historical-ranks';
export const BIHAR_PGMAC_R2_SOURCE='https://bceceboard.bihar.gov.in/pdf_Web/REV_PGMAC26_OCR_R2.pdf';
export const BIHAR_PGMAC_R2_PORTAL='https://www.bceceboard.bihar.gov.in/';
export const BIHAR_PGMAC_R2_TYPES=['DEGREE', 'DIPLOMA OPEN', 'DNB DEGREE', 'DNB DIPLOMA'] as const;
export const BIHAR_PGMAC_R2_CATEGORIES=['BC', 'EBC', 'EWS', 'MM', 'RCG', 'SC', 'SM', 'ST', 'UR'] as const;
export const BIHAR_PGMAC_R2_SEAT_TYPES=['OPEN SEAT','FEMALE SEAT'] as const;
export const BIHAR_PGMAC_R2_BRANCHES=['Anaesthesiology', 'Anatomy', 'Biochemistry', 'COMMUNITY MEDICINE', 'D.A.', 'D.C.H.', 'D.G.O.', 'D.M.R.D.', 'DERMATOLOGY', 'DIP. P.M.R.', 'Diploma in Tuborculosis and Chest Disease', 'E.N.T.', 'EMERGENCY MEDICINE', 'F.M.T.', 'General Medicine', 'General Surgery', 'Microbiology', 'OBS & GYNAE', 'OPHTHALMOLOGY', 'Orthopaedics', 'PHY.MED.& REHAB.', 'Paediatrics', 'Pathology', 'Pharmacology', 'Physiology', 'Psychiatry', 'RADIATION ONCOLOGY', 'RESPIRATORY MEDICINE', 'Radiodiagnosis'] as const;
export type BiharPgmacR2Filter={courseType:typeof BIHAR_PGMAC_R2_TYPES[number];branch:typeof BIHAR_PGMAC_R2_BRANCHES[number];category:typeof BIHAR_PGMAC_R2_CATEGORIES[number];seatType:typeof BIHAR_PGMAC_R2_SEAT_TYPES[number]};
export const BIHAR_PGMAC_R2_DEFAULT:BiharPgmacR2Filter={courseType:'DEGREE',branch:'General Medicine',category:'UR',seatType:'OPEN SEAT'};
const rank=z.number().int().min(1).max(3000000);
const row=z.object({id:z.string(),courseType:z.enum(BIHAR_PGMAC_R2_TYPES),institute:z.string().min(1).max(500),branch:z.enum(BIHAR_PGMAC_R2_BRANCHES),category:z.enum(BIHAR_PGMAC_R2_CATEGORIES),seatType:z.enum(BIHAR_PGMAC_R2_SEAT_TYPES),openingNeetRank:rank,closingNeetRank:rank,page:z.number().int().min(1).max(6),row:z.number().int().min(1).max(71)}).strict();
export type BiharPgmacR2Row=z.infer<typeof row>;
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Bihar Combined Entrance Competitive Examination Board'),exam:z.literal('PGMAC-2026'),round:z.literal('Revised Round 2'),metric:z.literal('NEET rank (source columns)'),reviewedOn:z.literal('2026-12-28'),source:z.literal(BIHAR_PGMAC_R2_SOURCE),portal:z.literal(BIHAR_PGMAC_R2_PORTAL),sourceSha256:z.literal('6e688eabf2a6515cf20993f82760018fcfcb00329d60fb10a647fc93db646e2c'),sourcePages:z.literal(6),sourceRows:z.literal(421),institutionLabels:z.literal(39),branchLabels:z.literal(29),courseTypeRows:z.object({'DEGREE':z.literal(358),'DNB DEGREE':z.literal(27),'DNB DIPLOMA':z.literal(31),'DIPLOMA OPEN':z.literal(5)}).strict(),categoryRows:z.object({'BC':z.literal(65),'EBC':z.literal(84),'EWS':z.literal(33),'UR':z.literal(155),'SC':z.literal(57),'ST':z.literal(2),'RCG':z.literal(11),'MM':z.literal(9),'SM':z.literal(5)}).strict(),seatTypeRows:z.object({'OPEN SEAT':z.literal(332),'FEMALE SEAT':z.literal(89)}).strict(),records:z.array(row).length(421)}).strict();
const PAGE_ROWS=[70,71,71,71,71,67];
export function parseBiharPgmacR2Ranks(input:unknown){
 const d=schema.parse(input),ids=new Set<string>(),keys=new Set<string>();
 for(const r of d.records){
  const key=JSON.stringify([r.courseType,r.institute,r.branch,r.category,r.seatType]);
  if(r.id!==[r.page,r.row].join(':')||r.row>PAGE_ROWS[r.page-1]||r.openingNeetRank>r.closingNeetRank||ids.has(r.id)||keys.has(key))throw new Error('Invalid Bihar PGMAC historical source row');
  ids.add(r.id);keys.add(key);
 }
 const digest=createHash('sha256').update(JSON.stringify(d.records.map(r=>[r.id,r.courseType,r.institute,r.branch,r.category,r.seatType,r.openingNeetRank,r.closingNeetRank,r.page,r.row]))).digest('hex');
 if(digest!=='7d56fe75c7597024f1ad543a72d89d09ac1a8ad0b9b9d6ecb97f49224ee679e7')throw new Error('Bihar PGMAC evidence changed');
 return d;
}
export const biharPgmacR2Data=parseBiharPgmacR2Ranks(source);
export function parseBiharPgmacR2Filters(input:Record<string,string|string[]|undefined>){
 if(input.courseCode!==undefined)return null; // Round 1 uses a different publisher field; do not silently map it.
 const courseType=input.courseType??BIHAR_PGMAC_R2_DEFAULT.courseType,branch=input.branch??BIHAR_PGMAC_R2_DEFAULT.branch,category=input.category??BIHAR_PGMAC_R2_DEFAULT.category,seatType=input.seatType??BIHAR_PGMAC_R2_DEFAULT.seatType;
 const valid=<T extends string>(v:unknown,list:readonly T[]):v is T=>typeof v==='string'&&list.some(x=>x===v);
 if(!valid(courseType,BIHAR_PGMAC_R2_TYPES)||!valid(branch,BIHAR_PGMAC_R2_BRANCHES)||!valid(category,BIHAR_PGMAC_R2_CATEGORIES)||!valid(seatType,BIHAR_PGMAC_R2_SEAT_TYPES))return null;
 return {courseType,branch,category,seatType};
}
export function queryBiharPgmacR2Rows(rows:readonly BiharPgmacR2Row[],f:BiharPgmacR2Filter){
 return rows.filter(r=>r.courseType===f.courseType&&r.branch===f.branch&&r.category===f.category&&r.seatType===f.seatType).sort((a,b)=>a.institute.localeCompare(b.institute));
}
