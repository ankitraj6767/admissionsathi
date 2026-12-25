import {z} from 'zod';
import source from '../../data/verified/keam-2026-engineering-phase2-last-ranks.json';
import {KEAM_SOURCE_CELLS} from './keam-source-cells';
export const KEAM_PATH='/kerala-keam-cutoffs';
export const KEAM_SOURCE='https://cee.kerala.gov.in/keam2026/list/lastrank/lastrank_engg_p2.pdf';
export const KEAM_PORTAL='https://cee.kerala.gov.in/keam2026/last_rank';
export const KEAM_CATEGORIES=['SM','EZ','MU','LA','DV','VK','BH','BX','KN','KU','SC','ST','EW'] as const;
const codes=z.enum(['KKE','TVE','RET','KCT','MAC','TCR','KNR','KTE','NSS','PKD','TKM','TRV']);
const identities={
    KKE:['Government Engineering College, Kozhikkode','G'],
    TVE:['College of Engineering,Thiruvananthapuram.','G'],
    RET:['Rajagiri School of Engineering and Technology, Ernakulam','S'],
    KCT:['Kelappaji College of Agricultural Engineering and Food Technology, Tavanur','G'],
    MAC:['Mar Athanasius College of Engineering, Kothamangalam','G'],
    TCR:['Govt. Engineering College,Thrissur.','G'],
    KNR:['Government College of Engineering, Kannur','G'],
    KTE:['Govt. Rajiv Gandhi Institute of Tech., Kottayam.','G'],
    NSS:['N S S College of Engineering, Palakkad','G'],
    PKD:['Government Engineering College, Palakkad','G'],
    TKM:['T K M College of Engineering, Kollam.','G'],
    TRV:['Government Engineering College Barton Hill, Thiruvananthapuram','G'],
} as const;
const record=z.object({collegeCode:codes,branchName:z.string().min(1),category:z.enum(KEAM_CATEGORIES),rankRaw:z.string().regex(/^[1-9]\d*$/),page:z.union([z.literal(1),z.literal(3),z.literal(11)])}).strict();
const schema=z.object({year:z.literal(2026),phase:z.literal('Second Phase Allotment'),issuer:z.literal('Office of the Commissioner for Entrance Examinations, Thiruvananthapuram'),reviewedOn:z.literal('2026-12-26'),publishedOn:z.literal('2026-07-20'),source:z.literal(KEAM_SOURCE),institutions:z.array(z.object({code:codes,name:z.string(),type:z.enum(['G','S'])}).strict()).length(12),records:z.array(record).length(Object.keys(KEAM_SOURCE_CELLS).length)}).strict();
export type KeamCutoffRow=z.infer<typeof record>;
export function parseKeamCutoffs(input:unknown){
    const result=schema.parse(input),seen=new Set<string>(),seenCodes=new Set<string>();
    for(const i of result.institutions){if(seenCodes.has(i.code)||identities[i.code].some((v,index)=>v!==[i.name,i.type][index]))throw new Error('Unverified source institution identity');seenCodes.add(i.code);}
    for(const r of result.records){const key=[r.collegeCode,r.branchName,r.category].join('|'),expected=KEAM_SOURCE_CELLS[key as keyof typeof KEAM_SOURCE_CELLS];if(seen.has(key)||!expected||expected[0]!==r.rankRaw||expected[1]!==r.page)throw new Error('Unverified source rank cell');seen.add(key);}
    return result;
}
export const keamCutoffData=parseKeamCutoffs(source);
export type KeamFilters={category:KeamCutoffRow['category'];college:'all'|KeamCutoffRow['collegeCode'];branch:string};
export const DEFAULT_KEAM_FILTERS:KeamFilters={category:'SM',college:'all',branch:'all'};
export function filterKeamRows(rows:KeamCutoffRow[],f:KeamFilters){return rows.filter(r=>r.category===f.category&&(f.college==='all'||r.collegeCode===f.college)&&(f.branch==='all'||r.branchName===f.branch));}
export function keamBranchOptions(rows:KeamCutoffRow[],college:KeamFilters['college']){return [...new Set(rows.filter(r=>college==='all'||r.collegeCode===college).map(r=>r.branchName))].sort();}
export function keamCollege(code:KeamCutoffRow['collegeCode']){return keamCutoffData.institutions.find(i=>i.code===code)!;}
