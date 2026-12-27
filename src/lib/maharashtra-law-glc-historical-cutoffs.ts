import 'server-only';
import {z} from 'zod';
import {createHash} from 'node:crypto';
import facts from '../../data/verified/maharashtra-law-glc-2026-cutoffs.json';
import {LAW_GLC_COLUMNS,LAW_GLC_DIVISIONS,LAW_GLC_ROUNDS,LAW_GLC_ROUND_LABELS,LAW_GLC_DIVISION_LABELS,LAW_GLC_SOURCE3,LAW_GLC_SOURCE5,parseGlcCell,type LawGlcScope} from './maharashtra-law-glc-scope';
const table=z.object({course:z.union([z.literal(3),z.literal(5)]),source:z.enum([LAW_GLC_SOURCE3,LAW_GLC_SOURCE5]),scope:z.array(z.tuple([z.string(),z.string()])).length(4),printed:z.string().regex(/^Printed On : 28\/12\/2026 \d:\d{2}:\d{2} AM$/),heading:z.string().min(1),columns:z.array(z.enum(LAW_GLC_COLUMNS)).length(8),rows:z.array(z.array(z.string()).length(8)).min(1).max(11)}).strict();
const schema=z.object({schemaVersion:z.literal(1),year:z.literal(2026),academicYear:z.literal('2026-27'),reviewedOn:z.literal('2026-12-28'),issuer:z.literal('State Common Entrance Test Cell, Maharashtra, Mumbai'),scope:z.literal('Government Law College Mumbai, two distinct programme levels, three exact division codes, regular Rounds I–III only'),tables:z.array(table).length(9)}).strict();
export type LawGlcTable=z.infer<typeof table>;
export const LAW_GLC_FACTS_HASH='894a7dfa1031566db3ae9b802776fb542a6c0cbb3cc31dd9129cdbc7a2b29867';
export function parseGlcFacts(input:unknown){
 if(createHash('sha256').update(JSON.stringify(input)+'\n','utf8').digest('hex')!==LAW_GLC_FACTS_HASH)throw new Error('GLC cutoff table facts changed');
 const d=schema.parse(input),keys=new Set<string>(),counts={rows:0,printed:0,blank:0,zero:0};
 for(const t of d.tables){
  const [[r,round],[univ,univLabel],[college,colLabel],[division,divLabel]]=t.scope;
  const scope=division as typeof LAW_GLC_DIVISIONS[number],roundKey=r as typeof LAW_GLC_ROUNDS[number],course=division==='2401710112'?3:5;
  if(!LAW_GLC_DIVISIONS.includes(scope)||!LAW_GLC_ROUNDS.includes(roundKey)||LAW_GLC_ROUND_LABELS[roundKey]!==round||keys.has(division+'|'+r)||course!==t.course||t.source!==(course===3?LAW_GLC_SOURCE3:LAW_GLC_SOURCE5)||univ!=='146'||univLabel!=='University of Mumbai, Mumbai'||college!==(course===3?'24017':'24013')||colLabel!==college+' - Government Law College'||divLabel!==division+'-'+LAW_GLC_DIVISION_LABELS[scope]||t.heading!==('CutOff List '+round+' ('+colLabel+' )\nDivision : '+divLabel)||t.columns.some((c,i)=>c!==LAW_GLC_COLUMNS[i]))throw new Error('GLC exact rendered source scope changed');
  keys.add(division+'|'+r);const rowKeys=new Set<string>();
  for(const row of t.rows){
   if(row[0]!==round||rowKeys.has(row[1]+'|'+row[2])||![(course===3?'MS':'MH'),'OMS','NRI'].includes(row[1]))throw new Error('GLC row scope changed');
   rowKeys.add(row[1]+'|'+row[2]);counts.rows++;
   for(const raw of row.slice(3)){
    const c=parseGlcCell(raw);
    if(c.status==='invalid')throw new Error('Invalid GLC printed cell');
    if(c.status==='blank'){counts.blank++;continue;}
    if(c.rankPrefix!==(row[1]==='OMS'?'OMS':'MH')||(c.rank===0&&row[1]!=='NRI'))throw new Error('GLC rank prefix mismatch');
    counts.printed++;if(c.rank===0)counts.zero++;
   }
  }
 }
 if(counts.rows!==81||counts.printed!==150||counts.blank!==255||counts.zero!==1||keys.size!==9)throw new Error('GLC table coverage changed');
 return d;
}
const data=parseGlcFacts(facts);
export const LAW_GLC_SUMMARY={tables:9,rows:81,cells:405,printed:150,blank:255,rankZero:1,positiveRanks:149,reviewedOn:data.reviewedOn};
export function getGlcTable(s:LawGlcScope){return data.tables.find(t=>t.scope[0][0]===s.round&&t.scope[3][0]===s.division)??null;}
