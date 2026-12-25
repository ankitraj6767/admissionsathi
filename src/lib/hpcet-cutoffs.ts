import {z} from 'zod';
import source from '../../data/verified/himachal-hpcet-2026-round2-cutoffs.json';
import {HPCET_SOURCE_CELLS,HPCET_SOURCE_IDENTITIES} from './hpcet-source-cells';
export const HPCET_PATH='/himachal-hpcet-cutoffs';
export const HPCET_SOURCE='https://himtu.ac.in/sites/default/files/2026-07/20072026_Cut-off%20B.Tech%20HPCET-2026%20Round%202.pdf';
export const HPCET_PORTAL='https://himtu.ac.in/notice-board?page=28';
const key=z.string().regex(/^institution-[1-9]$/);
const entry=z.object({institutionKey:key,branch:z.string().min(1),category:z.enum(['GENERAL','SC','ST','OBC','EWS','BHA','TFW','KM','AIQ','NRI']),subcategory:z.enum(['Main','DEF','BA','PH','SPT','IRDP']).nullable(),valueRaw:z.string().regex(/^[1-9]\d*$/),page:z.literal(1),tableRow:z.number().int().min(1).max(29),tableColumn:z.number().int().min(3).max(26)}).strict();
const schema=z.object({year:z.literal(2026),session:z.literal('2026-27'),round:z.literal('Round 2'),examBasis:z.literal('B.Tech ( HPCET )'),metric:z.literal('Published cutoff value (unit not stated)'),issuer:z.literal('Himachal Pradesh Technical University'),noticeDate:z.literal('2026-07-20'),reviewedOn:z.literal('2026-12-26'),source:z.literal(HPCET_SOURCE),portal:z.literal(HPCET_PORTAL),sourceSha256:z.literal('59471664a22c9753647c024add408fb3269385d3d24bca8f45c8252374411d4f'),institutions:z.array(z.object({key,name:z.string()}).strict()).length(9),records:z.array(entry).length(Object.keys(HPCET_SOURCE_CELLS).length)}).strict();
export type HpcetRow=z.infer<typeof entry>;
export function parseHpcetCutoffs(input:unknown){
    const result=schema.parse(input),seen=new Set<string>(),seenCodes=new Set<string>();
    for(const i of result.institutions){const expected=HPCET_SOURCE_IDENTITIES[i.key as keyof typeof HPCET_SOURCE_IDENTITIES];if(seenCodes.has(i.key)||expected!==i.name)throw new Error('Unverified source institution identity');seenCodes.add(i.key);}
    for(const r of result.records){const id=r.tableRow+':'+r.tableColumn,expected=HPCET_SOURCE_CELLS[id as keyof typeof HPCET_SOURCE_CELLS],actual=[r.institutionKey,r.branch,r.category,r.subcategory,r.valueRaw,r.page];if(seen.has(id)||!expected||expected.some((v,index)=>v!==actual[index]))throw new Error('Unverified cutoff source cell');seen.add(id);}
    return result;
}
export const hpcetData=parseHpcetCutoffs(source);
export const hpcetCategoryLabel=(r:Pick<HpcetRow,'category'|'subcategory'>)=>r.category+(r.subcategory?' · '+r.subcategory:'');
export const HPCET_CATEGORY_OPTIONS=[...new Set(hpcetData.records.map(hpcetCategoryLabel))].sort();
export type HpcetFilters={institution:string;branch:string;categoryColumn:string};
export const DEFAULT_HPCET_FILTERS:HpcetFilters={institution:'all',branch:'all',categoryColumn:'GENERAL · Main'};
export function hpcetInstitution(key:string){return hpcetData.institutions.find(i=>i.key===key)!;}
export function filterHpcetRows(rows:HpcetRow[],f:HpcetFilters){return rows.filter(r=>hpcetCategoryLabel(r)===f.categoryColumn&&(f.institution==='all'||r.institutionKey===f.institution)&&(f.branch==='all'||r.branch===f.branch));}
export function hpcetBranches(rows:HpcetRow[],institution:string){return [...new Set(rows.filter(r=>institution==='all'||r.institutionKey===institution).map(r=>r.branch))].sort();}
