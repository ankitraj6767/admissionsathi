import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/bihar-pgmac-ayush-2026-ranks.json';
export const BIHAR_PG_AYUSH_PATH='/bihar-pgmac-ayush-historical-ranks';
const rounds=['round2','round3','stray1'] as const;
// Preserve publisher rank strings, including the fractional stray-round printed value.
const rank=z.string().regex(/^[1-9]\d*(?:\.5)?$/);
const row=z.object({page:z.number().int().min(1).max(2),row:z.number().int().positive(),course:z.enum(['AYURVEDA','HOMEOPATHY','UNANI']).nullable(),institute:z.string().min(1),branch:z.string().min(1),category:z.enum(['UR','SC','BC','EBC','EWS','RCG']),courseType:z.enum(['OPEN','INSTITUTIONAL']),seatType:z.enum(['OPEN','OPEN SEAT','FEMALE SEAT']),openingAiapgetRank:rank,closingAiapgetRank:rank}).strict();
const report=z.object({key:z.enum(rounds),label:z.string(),title:z.string(),source:z.string().url(),sourceSha256:z.string().length(64),sourcePages:z.number().int().min(1).max(2),sourceRows:z.number().int().positive(),sourceColumns:z.union([z.literal(11),z.literal(12)]),coursePublished:z.boolean(),records:z.array(row)}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Bihar Combined Entrance Competitive Examination Board'),exam:z.literal('PGMAC[AYUSH]-2026'),metric:z.literal('AIAPGET rank (source columns)'),reviewedOn:z.literal('2026-12-28'),portal:z.literal('https://www.bceceboard.bihar.gov.in/'),rounds:z.array(report).length(3)}).strict();
export function parseBiharPgAyushEvidence(input:unknown){
 const d=schema.parse(input);
 const digest=createHash('sha256').update(JSON.stringify(d)).digest('hex');
 if(digest!=='a450720be1c797053252b813d61b46615e0b97b7e42927051e764132e19cb0c7')throw new Error('Bihar postgraduate AYUSH evidence changed');
 const counts=[[67,26],[38],[4]];
 for(const [i,s] of d.rounds.entries()){
  const pages=counts[i],n=pages.reduce((a,b)=>a+b,0);
  if(s.key!==rounds[i]||s.sourceRows!==n||s.records.length!==n||s.sourcePages!==pages.length||s.sourceColumns!==(i<2?12:11)||s.coursePublished!==(i<2)||s.source!==`https://bceceboard.bihar.gov.in/pdf_Web/PGAAC26_OCR_R${i+2}.pdf`)throw new Error('Invalid PGMAC AYUSH round');
  const keys=new Set<string>(),coordinates=new Set<string>();
  for(const r of s.records){
   const k=JSON.stringify([r.course,r.institute,r.branch,r.category,r.courseType,r.seatType]),coord=`${r.page}:${r.row}`;
   if(r.page>pages.length||r.row>pages[r.page-1]||Number(r.openingAiapgetRank)>Number(r.closingAiapgetRank)||keys.has(k)||coordinates.has(coord)||(r.course!==null)!==s.coursePublished||(i<2?!['OPEN SEAT','FEMALE SEAT'].includes(r.seatType):r.seatType!=='OPEN'))throw new Error('Invalid PGMAC AYUSH row');
   keys.add(k);coordinates.add(coord);
  }
 }
 return d;
}
export const biharPgAyushData=parseBiharPgAyushEvidence(source);
type Report=z.infer<typeof report>;
export function pgAyushScopeOptions(s:Report){
 return {courses:[...new Set(s.records.flatMap(r=>r.course===null?[]:[r.course]))].sort(),branches:[...new Set(s.records.map(r=>r.branch))].sort(),categories:[...new Set(s.records.map(r=>r.category))].sort(),courseTypes:[...new Set(s.records.map(r=>r.courseType))].sort(),seatTypes:[...new Set(s.records.map(r=>r.seatType))].sort()};
}
export function queryBiharPgAyush(input:Record<string,string|string[]|undefined>){
 const s=biharPgAyushData.rounds.find(r=>r.key===(input.round??'round2'));
 if(!s)return null;
 const opts=pgAyushScopeOptions(s),course=input.course??'',branch=input.branch??'',category=input.category??'',courseType=input.courseType??'',seatType=input.seatType??'';
 const valid=(v:unknown,l:readonly string[]):v is string=>typeof v==='string'&&(v===''||l.includes(v));
 if(!valid(course,opts.courses)||!valid(branch,opts.branches)||!valid(category,opts.categories)||!valid(courseType,opts.courseTypes)||!valid(seatType,opts.seatTypes)||(!s.coursePublished&&input.course!==undefined))return null;
 return {report:s,filters:{course,branch,category,courseType,seatType},options:opts,records:s.records.filter(r=>(!course||r.course===course)&&(!branch||r.branch===branch)&&(!category||r.category===category)&&(!courseType||r.courseType===courseType)&&(!seatType||r.seatType===seatType))};
}
