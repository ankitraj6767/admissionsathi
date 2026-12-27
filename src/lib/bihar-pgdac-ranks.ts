import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/bihar-pgdac-2026-ranks.json';
export const BIHAR_PGDAC_PATH='/bihar-pgdac-historical-ranks';
const rounds=['round1','round2','round3','stray'] as const;
const rank=z.number().int().positive().max(3000000);
const row=z.object({row:z.number().int().positive(),institute:z.string().min(1),branch:z.string().min(1),category:z.enum(['UR','BC','SC','EWS','EBC']),seatType:z.enum(['OPEN','FEMALE']).nullable(),openingNeetRank:rank,closingNeetRank:rank}).strict();
const report=z.object({key:z.enum(rounds),label:z.string(),title:z.string(),source:z.string().url(),sourceSha256:z.string().length(64),sourceRows:z.number().int().positive(),sourceColumns:z.union([z.literal(9),z.literal(10)]),seatTypePublished:z.boolean(),records:z.array(row)}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Bihar Combined Entrance Competitive Examination Board'),exam:z.literal('PGDAC-2026'),metric:z.literal('NEET rank (source columns)'),reviewedOn:z.literal('2026-12-28'),portal:z.literal('https://www.bceceboard.bihar.gov.in/'),rounds:z.array(report).length(4)}).strict();
export function parseBiharPgdacEvidence(input:unknown){
 const d=schema.parse(input);
 const digest=createHash('sha256').update(JSON.stringify(d)).digest('hex');
 if(digest!=='99de75776a77b029f6546d2cee17414fa9bb31b3bf04574687a9d85347e24253')throw new Error('Bihar PGDAC evidence changed');
 const counts=[14,9,13,4];
 for(const [i,s] of d.rounds.entries()){
  if(s.key!==rounds[i]||s.sourceRows!==counts[i]||s.records.length!==counts[i]||s.sourceColumns!==(i<2?10:9)||s.seatTypePublished!==(i<2)||s.source!==`https://bceceboard.bihar.gov.in/pdf_Web/PGDAC26_OCR_R${i+1}.pdf`)throw new Error('Invalid PGDAC round');
  const keys=new Set<string>();
  for(const [j,r] of s.records.entries()){
   const k=JSON.stringify([r.institute,r.branch,r.category,r.seatType]);
   if(r.row!==j+1||r.openingNeetRank>r.closingNeetRank||keys.has(k)||(r.seatType!==null)!==s.seatTypePublished)throw new Error('Invalid PGDAC row');
   keys.add(k);
  }
 }
 return d;
}
export const biharPgdacData=parseBiharPgdacEvidence(source);
type Report=z.infer<typeof report>;
export function pgdacScopeOptions(s:Report){
 return {branches:[...new Set(s.records.map(r=>r.branch))].sort(),categories:[...new Set(s.records.map(r=>r.category))].sort(),seatTypes:[...new Set(s.records.flatMap(r=>r.seatType===null?[]:[r.seatType]))].sort()};
}
export function queryBiharPgdac(input:Record<string,string|string[]|undefined>){
 const s=biharPgdacData.rounds.find(r=>r.key===(input.round??'round1'));
 if(!s)return null;
 const opts=pgdacScopeOptions(s),branch=input.branch??'',category=input.category??'',seatType=input.seatType??'';
 const valid=(v:unknown,l:readonly string[]):v is string=>typeof v==='string'&&(v===''||l.includes(v));
 if(!valid(branch,opts.branches)||!valid(category,opts.categories)||!valid(seatType,opts.seatTypes)||(!s.seatTypePublished&&input.seatType!==undefined))return null;
 return {report:s,filters:{branch,category,seatType},options:opts,records:s.records.filter(r=>(!branch||r.branch===branch)&&(!category||r.category===category)&&(!seatType||r.seatType===seatType))};
}
