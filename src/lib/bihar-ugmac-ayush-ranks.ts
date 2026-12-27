import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/bihar-ugmac-ayush-2026-ranks.json';
export const BIHAR_AYUSH_PATH='/bihar-ugmac-ayush-historical-ranks';
const rounds=['round1','round2','round3','stray1','stray2','stray3'] as const;
const rank=z.number().int().positive().max(3000000);
const row=z.object({page:z.number().int().min(1).max(2),row:z.number().int().positive(),institute:z.string().min(1),course:z.enum(['B.A.M.S.','B.H.M.S.','B.U.M.S.']),category:z.enum(['UR','SC','BC','EBC','EWS','RCG','ST','DQ']),seatType:z.enum(['OPEN','FEMALE','OPEN SEAT','FEMALE SEAT']),openingNeetRank:rank,closingNeetRank:rank}).strict();
const report=z.object({key:z.enum(rounds),label:z.string(),title:z.string(),source:z.string().url(),sourceSha256:z.string().length(64),sourcePages:z.number().int().min(1).max(2),sourceRows:z.number().int().positive(),sourceColumns:z.literal(10),records:z.array(row)}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Bihar Combined Entrance Competitive Examination Board'),exam:z.literal('UGMAC[AYUSH]-2026'),metric:z.literal('NEET rank (source columns)'),reviewedOn:z.literal('2026-12-28'),portal:z.literal('https://www.bceceboard.bihar.gov.in/'),rounds:z.array(report).length(6)}).strict();
export function parseBiharAyushEvidence(input:unknown){
 const d=schema.parse(input);
 const digest=createHash('sha256').update(JSON.stringify(d)).digest('hex');
 if(digest!=='7150605c95d69f28424ef9b091fa5c296f92f631aecb545990ebb2ffb6ae5efa')throw new Error('Bihar AYUSH evidence changed');
 const counts=[[52,5],[51,4],[41,6],[15],[12],[7]];
 for(const [i,s] of d.rounds.entries()){
  const pages=counts[i],n=pages.reduce((a,b)=>a+b,0);
  if(s.key!==rounds[i]||s.sourceRows!==n||s.records.length!==n||s.sourcePages!==pages.length||s.source!==`https://bceceboard.bihar.gov.in/pdf_Web/UGAAC26_OCR_R${i+1}.pdf`)throw new Error('Invalid UGMAC AYUSH round');
  const keys=new Set<string>(),coordinates=new Set<string>();
  for(const r of s.records){
   const k=JSON.stringify([r.institute,r.course,r.category,r.seatType]),coord=`${r.page}:${r.row}`;
   if(r.row>pages[r.page-1]||r.page>pages.length||r.openingNeetRank>r.closingNeetRank||keys.has(k)||coordinates.has(coord)||(i<2? !['OPEN','FEMALE'].includes(r.seatType): !['OPEN SEAT','FEMALE SEAT'].includes(r.seatType)))throw new Error('Invalid UGMAC AYUSH row');
   keys.add(k);coordinates.add(coord);
  }
 }
 return d;
}
export const biharAyushData=parseBiharAyushEvidence(source);
type Report=z.infer<typeof report>;
export function ayushScopeOptions(s:Report){
 return {courses:[...new Set(s.records.map(r=>r.course))].sort(),categories:[...new Set(s.records.map(r=>r.category))].sort(),seatTypes:[...new Set(s.records.map(r=>r.seatType))].sort()};
}
export function queryBiharAyush(input:Record<string,string|string[]|undefined>){
 const s=biharAyushData.rounds.find(r=>r.key===(input.round??'round1'));
 if(!s)return null;
 const opts=ayushScopeOptions(s),course=input.course??'',category=input.category??'',seatType=input.seatType??'';
 const valid=(v:unknown,l:readonly string[]):v is string=>typeof v==='string'&&(v===''||l.includes(v));
 if(!valid(course,opts.courses)||!valid(category,opts.categories)||!valid(seatType,opts.seatTypes))return null;
 return {report:s,filters:{course,category,seatType},options:opts,records:s.records.filter(r=>(!course||r.course===course)&&(!category||r.category===category)&&(!seatType||r.seatType===seatType))};
}
