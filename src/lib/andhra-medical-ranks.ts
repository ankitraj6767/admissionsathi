import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/andhra-2025-cq-medical-last-ranks.json';
import {ANDHRA_MEDICAL_SOURCE,ANDHRA_MEDICAL_PORTAL,ANDHRA_MEDICAL_SCOPES,ANDHRA_MEDICAL_CATEGORIES,ANDHRA_MEDICAL_TYPES} from './andhra-medical-rank-filters';
const row=z.object({id:z.string(),sourceLabel:z.string().min(1).max(20),scope:z.enum(ANDHRA_MEDICAL_SCOPES),code:z.string().regex(/^[A-Z]+$/),collegeName:z.string().min(1).max(220),collegeType:z.enum(ANDHRA_MEDICAL_TYPES),rosterSerial:z.number().int().min(1).max(37),category:z.enum(ANDHRA_MEDICAL_CATEGORIES),score:z.number().int().min(1).max(720),rank:z.number().int().min(1).max(3000000),sourceRow:z.number().int().min(2).max(42)}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Dr. NTR University of Health Sciences, A.P.'),edition:z.literal('2025–26'),publishedOn:z.literal('2026-05-07'),reviewedOn:z.literal('2026-12-28'),source:z.literal(ANDHRA_MEDICAL_SOURCE),portal:z.literal(ANDHRA_MEDICAL_PORTAL),sourceSha256:z.literal('ca2e97938aaebb7d19b0a3c413a4b1c52c4dadaa6a319f5d88210b58ff9acdae'),sourcePages:z.literal(2),sourceRows:z.literal(42),collegeScopeRows:z.literal(39),rosterColleges:z.literal(37),categoryCells:z.literal(504),scopeRows:z.object({AU:z.literal(21),SVU:z.literal(15),'SWI-APUR':z.literal(1),'SWI-AU':z.literal(1),'SWI-SVU':z.literal(1)}).strict(),counts:z.object({included:z.literal(362),collegeBlankExcluded:z.literal(106),areaSummaryPairsExcluded:z.literal(35),areaSummaryBlankExcluded:z.literal(1)}).strict(),records:z.array(row).length(362)}).strict();
export function parseAndhraMedicalRanks(input:unknown){
 const d=schema.parse(input),ids=new Set<string>(),keys=new Set<string>();
 for(const r of d.records){
  const key=[r.scope,r.code,r.category].join(':');
  const validScope=r.scope==='AU'?r.rosterSerial<=21&&r.sourceLabel===r.code:r.scope==='SVU'?r.rosterSerial>=22&&r.rosterSerial<=36&&r.sourceLabel===r.code:r.code==='SMCV'&&r.rosterSerial===37&&r.sourceLabel==='SMCV- '+r.scope.slice(4);
  if(!validScope||r.id!==[r.sourceRow,r.category].join(':')||ids.has(r.id)||keys.has(key))throw new Error('Invalid Andhra historical source pair');
  ids.add(r.id);keys.add(key);
 }
 const digest=createHash('sha256').update(JSON.stringify(d.records.map(r=>[r.id,r.sourceLabel,r.scope,r.code,r.collegeName,r.collegeType,r.rosterSerial,r.category,r.score,r.rank,r.sourceRow]))).digest('hex');
 if(digest!=='ba1ffa77a2e83bfbd732c7be4d4e2d36de60388e968d3e0657ed092fbe525aac')throw new Error('Andhra historical rank source changed');
 return d;
}
export const andhraMedicalData=parseAndhraMedicalRanks(source);
