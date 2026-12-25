import {z} from 'zod';
import source from '../../data/verified/nift-ug-2026-round3-orcr.json';
import {NIFT_UG_SOURCE_CELLS} from './nift-ug-source-cells';
export const NIFT_UG_PATH='/nift-ug-historical-ranks';
export const NIFT_UG_SOURCE='https://admissions.nic.in/NIFT/applicant/report/orcrreport.aspx?enc=yVQCIiq12npg+pcvNJRdcz9ilgefwIQSQ1SdToHtc94zdbjP9DOMpW41HcAxyDnd';
export const NIFT_UG_PORTAL='https://nift.admissions.nic.in/or-cr/';
const rank=z.string().regex(/^[1-9]\d*(\.\d+)?$/);
const entry=z.object({sourceSerial:z.number().int().positive(),round:z.literal('Round 3'),campus:z.string().min(1),programme:z.string().min(1),quota:z.string().min(1),category:z.string().min(1),openingRankRaw:rank,closingRankRaw:rank}).strict();
const schema=z.object({year:z.literal(2026),round:z.literal('Round 3'),scope:z.literal('NIFT UG Counselling'),rankKind:z.literal('Common Merit Rank'),issuer:z.literal('National Institute of Fashion Technology'),reviewedOn:z.literal('2026-12-26'),source:z.literal(NIFT_UG_SOURCE),portal:z.literal(NIFT_UG_PORTAL),tableSha256:z.literal('a51d679b69595e0106a58ad7f8daad26f046ace17b3f0c29584f695deed988e0'),records:z.array(entry).length(Object.keys(NIFT_UG_SOURCE_CELLS).length)}).strict();
export type NiftUgRow=z.infer<typeof entry>;
export function parseNiftUgCutoffs(input:unknown){
    const result=schema.parse(input),seen=new Set<number>();
    for(const r of result.records){const expected=NIFT_UG_SOURCE_CELLS[String(r.sourceSerial) as keyof typeof NIFT_UG_SOURCE_CELLS],actual=[r.round,r.campus,r.programme,r.quota,r.category,r.openingRankRaw,r.closingRankRaw];if(seen.has(r.sourceSerial)||!expected||expected.some((v,index)=>v!==actual[index])||Number(r.openingRankRaw)>Number(r.closingRankRaw))throw new Error('Unverified NIFT opening/closing rank pair');seen.add(r.sourceSerial);}
    return result;
}
export const niftUgData=parseNiftUgCutoffs(source);
export type NiftUgFilters={campus:string;programme:string;quota:string;category:string};
export const DEFAULT_NIFT_UG_FILTERS:NiftUgFilters={campus:'all',programme:'all',quota:'All India Quota',category:'Open'};
export function filterNiftUgRows(rows:NiftUgRow[],f:NiftUgFilters){return rows.filter(r=>r.category===f.category&&r.quota===f.quota&&(f.campus==='all'||r.campus===f.campus)&&(f.programme==='all'||r.programme===f.programme));}
export function niftUgOptions(rows:NiftUgRow[],key:'campus'|'programme'|'quota'|'category',campus='all'){return [...new Set(rows.filter(r=>campus==='all'||r.campus===campus).map(r=>r[key]))].sort();}
