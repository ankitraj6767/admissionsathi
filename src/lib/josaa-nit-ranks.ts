import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/josaa-2026-round5-nit-cse.json';
import {JOSAA_NIT_SOURCE_CELLS} from './josaa-nit-source-cells';
import supplement from '../../data/verified/josaa-2026-round5-nit-other-programmes.json';
import {JOSAA_NIT_SUPPLEMENT_SOURCE_CELLS} from './josaa-nit-supplement-source-cells';
import {JOSAA_NIT_SOURCE,JOSAA_NIT_PORTAL,JOSAA_NIT_PROGRAMME,JOSAA_NIT_RANK_LISTS,JOSAA_NIT_EXTRA_PROGRAMMES,type JosaaNitRow} from './josaa-nit-filters';
const rank=z.string().regex(/^[1-9]\d*P?$/);
const entry=z.object({sourceTableRow:z.number().int().min(1).max(6642),institute:z.string().min(1),programme:z.literal(JOSAA_NIT_PROGRAMME),quota:z.enum(['HS','OS','JK','GO','LA']),seatType:z.enum(['OPEN','EWS','OBC-NCL','SC','ST','OPEN (PwD)','EWS (PwD)','OBC-NCL (PwD)','SC (PwD)','ST (PwD)']),genderPool:z.enum(['Gender-Neutral','Female-only (including Supernumerary)']),openingRankRaw:rank,closingRankRaw:rank,openingRankList:z.enum(JOSAA_NIT_RANK_LISTS),closingRankList:z.enum(JOSAA_NIT_RANK_LISTS)}).strict();
const INSTITUTES=['National Institute of Technology, Tiruchirappalli','National Institute of Technology Karnataka, Surathkal','National Institute of Technology, Rourkela','National Institute of Technology, Warangal','National Institute of Technology Patna','National Institute of Technology, Jamshedpur','National Institute of Technology, Srinagar','National Institute of Technology, Silchar','National Institute of Technology Goa','National Institute of Technology Arunachal Pradesh'];
const schema=z.object({year:z.literal(2026),round:z.literal(5),academicCycle:z.literal('2026-27'),issuer:z.literal('Joint Seat Allocation Authority (JoSAA), hosted by NIC'),reviewedOn:z.literal('2026-12-26'),source:z.literal(JOSAA_NIT_SOURCE),portal:z.literal(JOSAA_NIT_PORTAL),sourceFilter:z.object({round:z.literal(5),instituteType:z.literal('National Institute of Technology'),institute:z.literal('ALL'),programme:z.literal('ALL'),seatType:z.literal('ALL')}).strict(),sourceTableRowCount:z.literal(6642),tableSha256:z.literal('83d93f663b2847e17f5ab6d84f9cd4036068b589341447cc493df7785e461702'),programme:z.literal(JOSAA_NIT_PROGRAMME),selectedInstitutes:z.array(z.string()).length(10),records:z.array(entry).length(Object.keys(JOSAA_NIT_SOURCE_CELLS).length)}).strict();
export function parseJosaaNitRanks(input:unknown){
 const d=schema.parse(input),seen=new Set<number>(),keys=new Set<string>();
 if(d.selectedInstitutes.some((name,i)=>name!==INSTITUTES[i]))throw new Error('Unverified NIT source institution coverage');
 for(const r of d.records){
  const expected=JOSAA_NIT_SOURCE_CELLS[String(r.sourceTableRow)],actual=[r.institute,r.programme,r.quota,r.seatType,r.genderPool,r.openingRankRaw,r.closingRankRaw],key=actual.slice(0,5).join('|');
  if(seen.has(r.sourceTableRow)||keys.has(key)||!expected||expected.some((v,i)=>v!==actual[i])||!INSTITUTES.includes(r.institute))throw new Error('Unverified JoSAA NIT source row');
  const ordinary=r.seatType.endsWith(' (PwD)')?'PwD category rank':r.seatType==='OPEN'?'Common Rank List':'Category rank';
  if(r.openingRankList!==(r.openingRankRaw.endsWith('P')?'Preparatory Rank List':ordinary)||r.closingRankList!==(r.closingRankRaw.endsWith('P')?'Preparatory Rank List':ordinary))throw new Error('Incorrect JoSAA rank list');
  if(!r.openingRankRaw.endsWith('P')&&!r.closingRankRaw.endsWith('P')&&Number(r.openingRankRaw)>Number(r.closingRankRaw))throw new Error('Source opening rank exceeds closing rank');
  seen.add(r.sourceTableRow);keys.add(key);
 }
 return d;
}
export const josaaNitCseData=parseJosaaNitRanks(source);

const PREVIOUS_ROWS_SHA256='a6ca788c45ac0984e6d9b9154edd02889f10707a802891770d3ff9154831ecc9';
const coverage=[
 {programme:JOSAA_NIT_EXTRA_PROGRAMMES[0],institutes:INSTITUTES},
 {programme:JOSAA_NIT_EXTRA_PROGRAMMES[1],institutes:['National Institute of Technology Patna','National Institute of Technology, Jamshedpur']},
 {programme:JOSAA_NIT_EXTRA_PROGRAMMES[2],institutes:['National Institute of Technology Patna','National Institute of Technology, Jamshedpur']}
];
const extraEntry=entry.extend({programme:z.enum(JOSAA_NIT_EXTRA_PROGRAMMES)});
const extraSchema=schema.omit({programme:true,selectedInstitutes:true,records:true}).extend({previousRowsSha256:z.literal(PREVIOUS_ROWS_SHA256),coverage:z.array(z.object({programme:z.enum(JOSAA_NIT_EXTRA_PROGRAMMES),institutes:z.array(z.string()).min(1)}).strict()).length(3),records:z.array(extraEntry).length(Object.keys(JOSAA_NIT_SUPPLEMENT_SOURCE_CELLS).length)}).strict();
function cells(r:JosaaNitRow){return [r.institute,r.programme,r.quota,r.seatType,r.genderPool,r.openingRankRaw,r.closingRankRaw];}
export function parseJosaaNitSupplement(input:unknown,previous:readonly JosaaNitRow[]){
 const d=extraSchema.parse(input),seen=new Set(previous.map(r=>r.sourceTableRow)),keys=new Set(previous.map(r=>cells(r).slice(0,5).join('|')));
 if(previous.length!==250||createHash('sha256').update(JSON.stringify(previous.map(cells)),'utf8').digest('hex')!==PREVIOUS_ROWS_SHA256)throw new Error('Previous 250 NIT CSE rows differ from verified official table');
 for(const [i,c] of d.coverage.entries()){const pin=coverage[i];if(c.programme!==pin.programme||c.institutes.length!==pin.institutes.length||c.institutes.some((name,j)=>name!==pin.institutes[j]))throw new Error('Unverified supplemental programme coverage');}
 for(const r of d.records){
  const expected=JOSAA_NIT_SUPPLEMENT_SOURCE_CELLS[String(r.sourceTableRow)],actual=cells(r),key=actual.slice(0,5).join('|');
  if(seen.has(r.sourceTableRow)||keys.has(key)||!expected||expected.some((v,i)=>v!==actual[i])||!coverage.find(c=>c.programme===r.programme)?.institutes.includes(r.institute))throw new Error('Unverified or overlapping NIT supplemental source row');
  const ordinary=r.seatType.endsWith(' (PwD)')?'PwD category rank':r.seatType==='OPEN'?'Common Rank List':'Category rank';
  if(r.openingRankList!==(r.openingRankRaw.endsWith('P')?'Preparatory Rank List':ordinary)||r.closingRankList!==(r.closingRankRaw.endsWith('P')?'Preparatory Rank List':ordinary))throw new Error('Incorrect JoSAA rank list');
  if(!r.openingRankRaw.endsWith('P')&&!r.closingRankRaw.endsWith('P')&&Number(r.openingRankRaw)>Number(r.closingRankRaw))throw new Error('Source opening rank exceeds closing rank');
  seen.add(r.sourceTableRow);keys.add(key);
 }
 return d;
}
export const josaaNitOtherData=parseJosaaNitSupplement(supplement,josaaNitCseData.records);
export const josaaNitData={year:josaaNitCseData.year,round:josaaNitCseData.round,academicCycle:josaaNitCseData.academicCycle,reviewedOn:josaaNitCseData.reviewedOn,selectedInstitutes:josaaNitCseData.selectedInstitutes,coverage:[{programme:JOSAA_NIT_PROGRAMME,institutes:INSTITUTES},...coverage],records:[...josaaNitCseData.records,...josaaNitOtherData.records]};
