import 'server-only';
import {createHash} from 'node:crypto';
import iiitSupplement from '../../data/verified/josaa-2026-round5-iiit-other-programmes.json';
import gftiSupplement from '../../data/verified/josaa-2026-round5-gfti-other-programmes.json';
import {JOSAA_IIIT_SUPPLEMENT_SOURCE_CELLS} from './josaa-iiit-supplement-source-cells';
import {JOSAA_GFTI_SUPPLEMENT_SOURCE_CELLS} from './josaa-gfti-supplement-source-cells';
import {z} from 'zod';
import source from '../../data/verified/josaa-2026-round5-iiit-gfti-cse.json';
import {JOSAA_IIIT_GFTI_SOURCE_CELLS} from './josaa-iiit-gfti-source-cells';
import {JOSAA_IIIT_GFTI_SOURCE,JOSAA_IIIT_GFTI_PORTAL,JOSAA_IIIT_GFTI_PROGRAMME,JOSAA_IIIT_GFTI_RANK_LISTS,JOSAA_IIIT_GFTI_EXTRA_PROGRAMMES,type JosaaIiitGftiRow} from './josaa-iiit-gfti-filters';
const rank=z.string().regex(/^[1-9]\d*P?$/);
const entry=z.object({scope:z.enum(['IIIT','GFTI']),sourceTableRow:z.number().int().min(1).max(1551),institute:z.string().min(1),programme:z.literal(JOSAA_IIIT_GFTI_PROGRAMME),quota:z.enum(['AI','HS','OS']),seatType:z.enum(['OPEN','EWS','OBC-NCL','SC','ST','OPEN (PwD)','EWS (PwD)','OBC-NCL (PwD)','SC (PwD)','ST (PwD)']),genderPool:z.enum(['Gender-Neutral','Female-only (including Supernumerary)']),openingRankRaw:rank,closingRankRaw:rank,openingRankList:z.enum(JOSAA_IIIT_GFTI_RANK_LISTS),closingRankList:z.enum(JOSAA_IIIT_GFTI_RANK_LISTS)}).strict();

const SOURCE_PINS=[
  {
    "scope": "IIIT",
    "sourceFilter": {
      "round": 5,
      "instituteType": "Indian Institute of Information Technology",
      "institute": "ALL",
      "programme": "ALL",
      "seatType": "ALL"
    },
    "sourceTableRowCount": 1363,
    "tableSha256": "4be63ac5758f936fceb12e4c6b40d21c040e8ee8c31837ad712ac1dc5b33e59b",
    "selectedInstitutes": [
      "Indian Institute of Information Technology (IIIT) Pune",
      "Indian Institute of Information Technology (IIIT), Sri City, Chittoor",
      "Pt. Dwarka Prasad Mishra Indian Institute of Information Technology, Design & Manufacture Jabalpur",
      "Indian Institute of Information Technology(IIIT), Vadodara, Gujrat",
      "Indian Institute of Information Technology, Design & Manufacturing, Kancheepuram",
      "Atal Bihari Vajpayee Indian Institute of Information Technology & Management Gwalior",
      "Indian Institute of Information Technology Guwahati",
      "Indian Institute of Information Technology Bhagalpur",
      "Indian Institute of Information Technology(IIIT) Una, Himachal Pradesh",
      "Indian Institute of Information Technology (IIIT) Ranchi"
    ]
  },
  {
    "scope": "GFTI",
    "sourceFilter": {
      "round": 5,
      "instituteType": "Government Funded Technical Institutions",
      "institute": "ALL",
      "programme": "ALL",
      "seatType": "ALL"
    },
    "sourceTableRowCount": 1551,
    "tableSha256": "a4c1cc1417718ea2e1c6caef5bb12c7f585451eb568dd4d6960d6c66c27d8f73",
    "selectedInstitutes": [
      "Assam University, Silchar",
      "Punjab Engineering College, Chandigarh",
      "National Institute of Advanced Manufacturing Technology, Ranchi",
      "International Institute of Information Technology, Naya Raipur",
      "Birla Institute of Technology, Patna Off-Campus",
      "Birla Institute of Technology, Deoghar Off-Campus",
      "Birla Institute of Technology, Mesra, Ranchi",
      "Jawaharlal Nehru University, Delhi",
      "International Institute of Information Technology, Bhubaneswar",
      "National Institute of Electronics and Information Technology, Patna (Bihar)"
    ]
  }
] as const;
const descriptor=z.object({scope:z.enum(['IIIT','GFTI']),sourceFilter:z.object({round:z.literal(5),instituteType:z.string(),institute:z.literal('ALL'),programme:z.literal('ALL'),seatType:z.literal('ALL')}).strict(),sourceTableRowCount:z.number().int().positive(),tableSha256:z.string().regex(/^[a-f0-9]{64}$/),selectedInstitutes:z.array(z.string()).length(10)}).strict();
const schema=z.object({year:z.literal(2026),round:z.literal(5),academicCycle:z.literal('2026-27'),issuer:z.literal('Joint Seat Allocation Authority (JoSAA), hosted by NIC'),reviewedOn:z.literal('2026-12-26'),source:z.literal(JOSAA_IIIT_GFTI_SOURCE),portal:z.literal(JOSAA_IIIT_GFTI_PORTAL),programme:z.literal(JOSAA_IIIT_GFTI_PROGRAMME),sources:z.array(descriptor).length(2),records:z.array(entry).length(Object.keys(JOSAA_IIIT_GFTI_SOURCE_CELLS).length)}).strict();
export function parseJosaaIiitGftiRanks(input:unknown){
 const d=schema.parse(input),seen=new Set<string>(),keys=new Set<string>();
 for(const [i,s] of d.sources.entries()){
  const pin=SOURCE_PINS[i];
  if(s.scope!==pin.scope||s.sourceFilter.instituteType!==pin.sourceFilter.instituteType||s.sourceTableRowCount!==pin.sourceTableRowCount||s.tableSha256!==pin.tableSha256||s.selectedInstitutes.some((name,j)=>name!==pin.selectedInstitutes[j]))throw new Error('Unverified JoSAA type-scoped source');
 }
 for(const r of d.records){
  const source=d.sources.find(s=>s.scope===r.scope),id=r.scope+':'+r.sourceTableRow,expected=JOSAA_IIIT_GFTI_SOURCE_CELLS[id],actual=[r.institute,r.programme,r.quota,r.seatType,r.genderPool,r.openingRankRaw,r.closingRankRaw],key=r.scope+'|'+actual.slice(0,5).join('|');
  if(seen.has(id)||keys.has(key)||!expected||expected.some((v,i)=>v!==actual[i])||!source||!source.selectedInstitutes.includes(r.institute)||r.sourceTableRow>source.sourceTableRowCount)throw new Error('Unverified source-scoped JoSAA row');
  const ordinary=r.seatType.endsWith(' (PwD)')?'PwD category rank':r.seatType==='OPEN'?'Common Rank List':'Category rank';
  if(r.openingRankList!==(r.openingRankRaw.endsWith('P')?'Preparatory Rank List':ordinary)||r.closingRankList!==(r.closingRankRaw.endsWith('P')?'Preparatory Rank List':ordinary))throw new Error('Incorrect JoSAA rank list');
  if(!r.openingRankRaw.endsWith('P')&&!r.closingRankRaw.endsWith('P')&&Number(r.openingRankRaw)>Number(r.closingRankRaw))throw new Error('Source opening rank exceeds closing rank');
  seen.add(id);keys.add(key);
 }
 return d;
}
export const josaaIiitGftiCseData=parseJosaaIiitGftiRanks(source);

const PREVIOUS_ROWS_SHA256='6b206a8120a941ca7e22e5f338a00cc8ebfa1d41862550209c8cf92ad7a4df06';
const extraEntry=entry.extend({programme:z.enum(JOSAA_IIIT_GFTI_EXTRA_PROGRAMMES)});
const extraSchema=schema.omit({programme:true,sources:true,records:true}).extend({previousRowsSha256:z.literal(PREVIOUS_ROWS_SHA256),sourceDescriptor:descriptor,records:z.array(extraEntry)}).strict();
export function parseJosaaIiitGftiSupplement(inputIIIT:unknown,inputGFTI:unknown,previous:readonly JosaaIiitGftiRow[]){
 if(previous.length!==248||createHash('sha256').update(JSON.stringify(previous)).digest('hex')!==PREVIOUS_ROWS_SHA256)throw new Error('Previous CSE rows differ from official source');
 const seen=new Set(previous.map(r=>r.scope+':'+r.sourceTableRow));const key=(r:JosaaIiitGftiRow)=>[r.scope,r.institute,r.programme,r.quota,r.seatType,r.genderPool].join('|');const keys=new Set(previous.map(key));
 const manifests=[extraSchema.parse(inputIIIT),extraSchema.parse(inputGFTI)];const pins=[JOSAA_IIIT_SUPPLEMENT_SOURCE_CELLS,JOSAA_GFTI_SUPPLEMENT_SOURCE_CELLS];
 for(const [i,m] of manifests.entries()){
  const src=m.sourceDescriptor;const pin=SOURCE_PINS[i];if(src.scope!==pin.scope||src.sourceFilter.instituteType!==pin.sourceFilter.instituteType||src.sourceTableRowCount!==pin.sourceTableRowCount||src.tableSha256!==pin.tableSha256||src.selectedInstitutes.some((name,j)=>name!==pin.selectedInstitutes[j])||m.records.length!==Object.keys(pins[i]).length)throw new Error('Unverified supplemental source scope or count');
  for(const r of m.records){const id=r.scope+':'+r.sourceTableRow,expected=pins[i][String(r.sourceTableRow)],actual=[r.institute,r.programme,r.quota,r.seatType,r.genderPool,r.openingRankRaw,r.closingRankRaw];if(r.scope!==src.scope||!src.selectedInstitutes.includes(r.institute)||r.sourceTableRow>src.sourceTableRowCount||seen.has(id)||keys.has(key(r))||!expected||expected.some((v,j)=>v!==actual[j]))throw new Error('Unverified overlapping supplemental JoSAA row');const ordinary=r.seatType.endsWith(' (PwD)')?'PwD category rank':r.seatType==='OPEN'?'Common Rank List':'Category rank';if(r.openingRankList!==(r.openingRankRaw.endsWith('P')?'Preparatory Rank List':ordinary)||r.closingRankList!==(r.closingRankRaw.endsWith('P')?'Preparatory Rank List':ordinary))throw new Error('Incorrect JoSAA rank list');if(!r.openingRankRaw.endsWith('P')&&!r.closingRankRaw.endsWith('P')&&Number(r.openingRankRaw)>Number(r.closingRankRaw))throw new Error('Source opening rank exceeds closing rank');seen.add(id);keys.add(key(r));}
 }
 return manifests.flatMap(m=>m.records);
}
const extra=parseJosaaIiitGftiSupplement(iiitSupplement,gftiSupplement,josaaIiitGftiCseData.records);
export const josaaIiitGftiData={...josaaIiitGftiCseData,records:[...josaaIiitGftiCseData.records,...extra]};
