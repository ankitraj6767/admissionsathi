import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/bihar-ugmac-2026-stray-ranks.json';
export const BIHAR_UGMAC_STRAY_PATH='/bihar-ugmac-stray-historical-ranks';
const rounds=['stray','special','special2'] as const;
const courses=['M.B.B.S.','B.D.S.','B.V.Sc. & A.H.','B.F.Sc.','B.F.Sc.(Self Finance)'] as const;
const rank=z.number().int().positive().max(3000000);
const row=z.object({page:z.number().int().min(1).max(2),row:z.number().int().positive(),institute:z.string().min(1),course:z.enum(courses),seatType:z.enum(['General','Female']),category:z.enum(['UR','DQ','SC','EWS','EBC','RCG','BC','NRI','MM','SM']),openingNeetRank:rank,closingNeetRank:rank}).strict();
const report=z.object({key:z.enum(rounds),label:z.string(),title:z.string(),source:z.string().url(),sourceSha256:z.string().length(64),sourcePages:z.number().int().min(1).max(2),sourceRows:z.number().int().positive(),sourceColumns:z.literal(10),courseRows:z.record(z.string(),z.number().int().positive()),records:z.array(row)}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Bihar Combined Entrance Competitive Examination Board'),exam:z.literal('UGMAC-2026'),metric:z.literal('NEET rank (source columns)'),reviewedOn:z.literal('2026-12-28'),portal:z.literal('https://www.bceceboard.bihar.gov.in/'),rounds:z.array(report).length(3)}).strict();
export function parseBiharUgmacStrayEvidence(input:unknown){
 const d=schema.parse(input);
 const digest=createHash('sha256').update(JSON.stringify(d)).digest('hex');
 if(digest!=='1043aea084cdc0af72257d8bc034dec6521849027fb6a6a6f68620c902d26525')throw new Error('Bihar UGMAC stray evidence changed');
 const counts=[[57,6],[36],[21]];
 for(const [i,s] of d.rounds.entries()){
  const pages=counts[i],n=pages.reduce((a,b)=>a+b,0);
  if(s.key!==rounds[i]||s.sourceRows!==n||s.records.length!==n||s.sourcePages!==pages.length||s.source!==`https://bceceboard.bihar.gov.in/pdf_Web/UGMAC26_OCR_R${i+4}.pdf`)throw new Error('Invalid UGMAC stray report');
  const keys=new Set<string>(),coords=new Set<string>(),courseCounts:Record<string,number>={};
  for(const r of s.records){
   const k=JSON.stringify([r.institute,r.course,r.category,r.seatType]),coord=`${r.page}:${r.row}`;
   if(r.page>pages.length||r.row>pages[r.page-1]||r.openingNeetRank>r.closingNeetRank||keys.has(k)||coords.has(coord))throw new Error('Invalid UGMAC stray row');
   keys.add(k);coords.add(coord);courseCounts[r.course]=(courseCounts[r.course]??0)+1;
  }
  if(Object.keys(courseCounts).length!==Object.keys(s.courseRows).length||Object.entries(courseCounts).some(([c,n])=>s.courseRows[c]!==n))throw new Error('UGMAC stray course total mismatch');
 }
 return d;
}
export const biharUgmacStrayData=parseBiharUgmacStrayEvidence(source);
export function queryBiharUgmacStray(input:Record<string,string|string[]|undefined>){
 const s=biharUgmacStrayData.rounds.find(r=>r.key===(input.round??'stray'));
 if(!s)return null;
 const availableCourses=[...new Set(s.records.map(r=>r.course))];
 const course=input.course??'M.B.B.S.';
 const valid=(v:unknown,l:readonly string[]):v is string=>typeof v==='string'&&l.includes(v);
 if(!valid(course,availableCourses))return null;
 const scoped=s.records.filter(r=>r.course===course);
 const categories=[...new Set(scoped.map(r=>r.category))].sort(),seatTypes=[...new Set(scoped.map(r=>r.seatType))].sort();
 const category=input.category??'',seatType=input.seatType??'';
 if(!valid(category,['',...categories])||!valid(seatType,['',...seatTypes]))return null;
 return {report:s,course,category,seatType,availableCourses,categories,seatTypes,scopedRows:scoped.length,records:scoped.filter(r=>(!category||r.category===category)&&(!seatType||r.seatType===seatType))};
}
