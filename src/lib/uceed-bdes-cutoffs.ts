import {z} from 'zod';
import source from '../../data/verified/uceed-bdes-2026-orcr.json';
import {UCEED_BDES_SOURCE_CELLS} from './uceed-bdes-source-cells';
export const UCEED_BDES_PATH='/uceed-bdes-historical-ranks';
export const UCEED_BDES_PORTAL='https://www.uceed.iitb.ac.in/2026/announcements.html';
export const UCEED_BDES_PDF=(round:number)=>`https://www.uceed.iitb.ac.in/2026/assets/downloads/docs/BDES2026_Seat_Allotment_Round_${round}.pdf#page=4`;
const entry=z.object({id:z.string(),round:z.number().int().min(1).max(5),institute:z.string().min(1),category:z.string().min(1),rankKind:z.enum(['All India Rank (AIR)','Respective category rank','PwD rank within respective category']),openingRank:z.number().int().positive(),closingRank:z.number().int().positive(),sourceRow:z.number().int().min(1).max(7),sourceCategoryColumn:z.number().int().min(1).max(11)}).strict();
const doc=z.object({round:z.number().int().min(1).max(5),publishedOn:z.string(),page:z.literal(4),url:z.string(),sha256:z.string().regex(/^[a-f0-9]{64}$/)}).strict();
const schema=z.object({year:z.literal(2026),academicYear:z.literal('2026–2027'),programme:z.literal('B.Des'),issuer:z.literal('UCEED, IIT Bombay'),reviewedOn:z.literal('2026-12-26'),portal:z.literal(UCEED_BDES_PORTAL),sources:z.array(doc).length(5),records:z.array(entry).length(Object.keys(UCEED_BDES_SOURCE_CELLS).length)}).strict();
export type UceedBdesRow=z.infer<typeof entry>;
const SOURCE_PINS=[
 ['2026-04-21','03556978f9ff3a03fd8ada89932510b4c996549b727cccfbddaae0b0457b6a58'],
 ['2026-05-19','51b9a0b20d1aac702efa48a69d3fd22b5b44b542c3d7e696b78719cdc799e6b2'],
 ['2026-06-10','bb386ea20eae7a939982c0142d2b3df321bdab0fd21e120f88e474e2c1a63d80'],
 ['2026-06-24','cd6a13f9bc00b654814b8be97712cf5899fce56193521607bb3b192ac53e7295'],
 ['2026-07-09','9a2b2d4bca211bcbadc5cade9141927536784e55e520e1bc1b10f6c7bfab7fc3']
];
export function parseUceedBdesCutoffs(input:unknown){
 const d=schema.parse(input),seen=new Set<string>();
 d.sources.forEach((s,i)=>{if(s.round!==i+1||s.publishedOn!==SOURCE_PINS[i][0]||s.sha256!==SOURCE_PINS[i][1]||s.url!==UCEED_BDES_PDF(i+1).split('#')[0])throw new Error('Unverified UCEED source');});
 for(const r of d.records){const expected=UCEED_BDES_SOURCE_CELLS[r.id as keyof typeof UCEED_BDES_SOURCE_CELLS],actual=[r.round,r.institute,r.category,r.rankKind,r.openingRank,r.closingRank,r.sourceRow,r.sourceCategoryColumn];if(seen.has(r.id)||!expected||expected.some((v,i)=>v!==actual[i])||r.openingRank>r.closingRank)throw new Error('Unverified UCEED rank pair');seen.add(r.id);}
 return d;
}
export const uceedBdesData=parseUceedBdesCutoffs(source);
export type UceedBdesFilters={round:number;institute:string;category:string};
export const DEFAULT_UCEED_BDES_FILTERS:UceedBdesFilters={round:5,institute:'all',category:'Open'};
export function filterUceedBdesRows(rows:UceedBdesRow[],f:UceedBdesFilters){return rows.filter(r=>r.round===f.round&&r.category===f.category&&(f.institute==='all'||r.institute===f.institute));}
export function uceedBdesOptions(rows:UceedBdesRow[],key:'institute'|'category'){return [...new Set(rows.map(r=>r[key]))].sort();}
