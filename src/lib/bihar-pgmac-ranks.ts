import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/bihar-pgmac-2026-round1-ranks.json';
export const BIHAR_PGMAC_PATH='/bihar-pgmac-historical-ranks';
export const BIHAR_PGMAC_SOURCE='https://bceceboard.bihar.gov.in/pdf_Web/PGMAC26_OCR_R1.pdf';
export const BIHAR_PGMAC_PORTAL='https://www.bceceboard.bihar.gov.in/';
export const BIHAR_PGMAC_TYPES=['DEGREE','DNB DEGREE','DNB DIPLOMA','DIPLOMA OPEN','DIPLOMA REMOTE'] as const;
export const BIHAR_PGMAC_COURSE_CODES=['UR','EBC','BC','SC','EWS','MUSLUM MINORITY','RCG','SIKH MINORITY','NRI','DQ','ST'] as const;
export const BIHAR_PGMAC_SEAT_TYPES=['OPEN SEAT','FEMALE SEAT'] as const;
export const BIHAR_PGMAC_BRANCHES=['Anaesthesiology','Anatomy','Biochemistry','COMMUNITY MEDICINE','D.A.','D.C.H.','D.G.O.','D.M.R.D.','D.O./D.O.M.S.','DERMATOLOGY','DIP. P.M.R.','Diploma in Tuborculosis and Chest Disease','E.N.T.','EMERGENCY MEDICINE','F.M.T.','General Medicine','General Surgery','Microbiology','OBS & GYNAE','OPHTHALMOLOGY','Orthopaedics','Paediatrics','Pathology','Pharmacology','PHY.MED.& REHAB.','Physiology','Psychiatry','RADIATION ONCOLOGY','Radiodiagnosis','RESPIRATORY MEDICINE'] as const;
export type BiharPgmacFilter={courseType:typeof BIHAR_PGMAC_TYPES[number];branch:typeof BIHAR_PGMAC_BRANCHES[number];courseCode:typeof BIHAR_PGMAC_COURSE_CODES[number];seatType:typeof BIHAR_PGMAC_SEAT_TYPES[number]};
export const BIHAR_PGMAC_DEFAULT:BiharPgmacFilter={courseType:'DEGREE',branch:'General Medicine',courseCode:'UR',seatType:'OPEN SEAT'};
const rank=z.number().int().min(1).max(3000000);
const row=z.object({id:z.string(),courseType:z.enum(BIHAR_PGMAC_TYPES),institute:z.string().min(1).max(500),branch:z.enum(BIHAR_PGMAC_BRANCHES),courseCode:z.enum(BIHAR_PGMAC_COURSE_CODES),seatType:z.enum(BIHAR_PGMAC_SEAT_TYPES),openingNeetRank:rank,closingNeetRank:rank,page:z.number().int().min(1).max(10),row:z.number().int().min(1).max(61)}).strict();
export type BiharPgmacRow=z.infer<typeof row>;
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Bihar Combined Entrance Competitive Examination Board'),exam:z.literal('PGMAC-2026'),round:z.literal('Round 1'),metric:z.literal('NEET rank (source columns)'),reviewedOn:z.literal('2026-12-28'),source:z.literal(BIHAR_PGMAC_SOURCE),portal:z.literal(BIHAR_PGMAC_PORTAL),sourceSha256:z.literal('67fa17f204108a544beb4082b1abfb03551f99635631938a46c032a1d65bbeb5'),sourcePages:z.literal(10),sourceRows:z.literal(487),institutionLabels:z.literal(39),branchLabels:z.literal(30),courseTypeRows:z.object({DEGREE:z.literal(421),'DNB DEGREE':z.literal(31),'DNB DIPLOMA':z.literal(29),'DIPLOMA OPEN':z.literal(5),'DIPLOMA REMOTE':z.literal(1)}).strict(),courseCodeRows:z.object({UR:z.literal(173),EBC:z.literal(95),BC:z.literal(67),SC:z.literal(66),EWS:z.literal(34),'MUSLUM MINORITY':z.literal(19),RCG:z.literal(13),'SIKH MINORITY':z.literal(10),NRI:z.literal(5),DQ:z.literal(4),ST:z.literal(1)}).strict(),seatTypeRows:z.object({'OPEN SEAT':z.literal(393),'FEMALE SEAT':z.literal(94)}).strict(),records:z.array(row).length(487)}).strict();
const PAGE_ROWS=[61,56,61,54,39,61,46,56,48,5];
export function parseBiharPgmacRanks(input:unknown){
 const d=schema.parse(input),ids=new Set<string>(),keys=new Set<string>();
 for(const r of d.records){
  const key=JSON.stringify([r.courseType,r.institute,r.branch,r.courseCode,r.seatType]);
  if(r.id!==[r.page,r.row].join(':')||r.row>PAGE_ROWS[r.page-1]||r.openingNeetRank>r.closingNeetRank||ids.has(r.id)||keys.has(key))throw new Error('Invalid Bihar PGMAC historical source row');
  ids.add(r.id);keys.add(key);
 }
 const digest=createHash('sha256').update(JSON.stringify(d.records.map(r=>[r.id,r.courseType,r.institute,r.branch,r.courseCode,r.seatType,r.openingNeetRank,r.closingNeetRank,r.page,r.row]))).digest('hex');
 if(digest!=='e5b7477a1c835f32ceb067774116df9eb72e6050cc2a3ecd763bdbacc1db0470')throw new Error('Bihar PGMAC evidence changed');
 return d;
}
export const biharPgmacData=parseBiharPgmacRanks(source);
export function parseBiharPgmacFilters(input:Record<string,string|string[]|undefined>){
 const courseType=input.courseType??BIHAR_PGMAC_DEFAULT.courseType,branch=input.branch??BIHAR_PGMAC_DEFAULT.branch,courseCode=input.courseCode??BIHAR_PGMAC_DEFAULT.courseCode,seatType=input.seatType??BIHAR_PGMAC_DEFAULT.seatType;
 const valid=<T extends string>(v:unknown,list:readonly T[]):v is T=>typeof v==='string'&&list.some(x=>x===v);
 if(!valid(courseType,BIHAR_PGMAC_TYPES)||!valid(branch,BIHAR_PGMAC_BRANCHES)||!valid(courseCode,BIHAR_PGMAC_COURSE_CODES)||!valid(seatType,BIHAR_PGMAC_SEAT_TYPES))return null;
 return {courseType,branch,courseCode,seatType};
}
export function queryBiharPgmacRows(rows:readonly BiharPgmacRow[],f:BiharPgmacFilter){
 return rows.filter(r=>r.courseType===f.courseType&&r.branch===f.branch&&r.courseCode===f.courseCode&&r.seatType===f.seatType).sort((a,b)=>a.institute.localeCompare(b.institute));
}
