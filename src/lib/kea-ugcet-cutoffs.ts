import {z} from 'zod';
import source from '../../data/verified/kea-ugcet-2025-session1-rest-of-karnataka.json';
import {KEA_SOURCE_CELLS} from './kea-ugcet-source-cells';
export const KEA_PATH='/karnataka-kcet-cutoffs';
export const KEA_SOURCE='https://cetonline.karnataka.gov.in/keawebentry456/ugcet2025/PROF_CODE_E_R_R1english.pdf';
export const KEA_PORTAL='https://cetonline.karnataka.gov.in/kea/';
export const KEA_CATEGORIES=['1G','2AG','2BG','3AG','3BG','GM','GMK','GMR','SCG','STG'] as const;
const codes=z.enum(['E001','E003','E005','E006']);
const identities={
    E001:['Univesity of Visvesvaraya College of Engineering (A State Autonomous Public University on IIT Model) K R Circle, Bangalore','University of Visvesvaraya College of Engineering',1],
    E003:['B M S College of Engineering, Basavanagudi, Bangalore (AUTONOMOUS)','B M S College of Engineering',1],
    E005:['R. V. College of Engineering, Bangalore(AUTONOMOUS)','R. V. College of Engineering',2],
    E006:['M S Ramaiah Institute of Technology, Bangalore(AUTONOMOUS)','M S Ramaiah Institute of Technology',3],
} as const;
const record=z.object({collegeCode:codes,branchName:z.string().min(1),category:z.enum(KEA_CATEGORIES),rankRaw:z.string().regex(/^[1-9]\d*(\.\d{1,3})?$/),page:z.number().int().min(1).max(3)}).strict();
const schema=z.object({year:z.literal(2025),cycle:z.literal('2025-26'),session:z.literal('Session- 1 Allotment Cut-Off'),seatType:z.literal('Rest Of karnataka Cut-Off Ranks'),issuer:z.literal('Karnataka Examinations Authority'),reviewedOn:z.literal('2026-12-26'),generatedAt:z.literal('04-08-2025 13:21:42'),source:z.literal(KEA_SOURCE),institutions:z.array(z.object({code:codes,sourceName:z.string(),name:z.string(),page:z.number().int()}).strict()).length(4),records:z.array(record).length(Object.keys(KEA_SOURCE_CELLS).length)}).strict();
export type KeaCutoffRow=z.infer<typeof record>;
export function parseKeaCutoffs(input:unknown){
    const result=schema.parse(input),seen=new Set<string>(),seenCodes=new Set<string>();
    for(const i of result.institutions){
        if(seenCodes.has(i.code)||identities[i.code].some((v,index)=>v!==[i.sourceName,i.name,i.page][index]))throw new Error('Unverified source institution identity');
        seenCodes.add(i.code);
    }
    for(const r of result.records){
        const key=[r.collegeCode,r.branchName,r.category].join('|'),expected=KEA_SOURCE_CELLS[key as keyof typeof KEA_SOURCE_CELLS];
        if(seen.has(key)||!expected||expected[0]!==r.rankRaw||expected[1]!==r.page)throw new Error('Unverified source rank cell');
        seen.add(key);
    }
    return result;
}
export const keaCutoffData=parseKeaCutoffs(source);
export type KeaFilters={category:KeaCutoffRow['category'];college:'all'|KeaCutoffRow['collegeCode'];branch:string};
export const DEFAULT_KEA_FILTERS:KeaFilters={category:'GM',college:'all',branch:'all'};
export function filterKeaRows(rows:KeaCutoffRow[],f:KeaFilters){return rows.filter(r=>r.category===f.category&&(f.college==='all'||r.collegeCode===f.college)&&(f.branch==='all'||r.branchName===f.branch));}
export function keaBranchOptions(rows:KeaCutoffRow[],college:KeaFilters['college']){return [...new Set(rows.filter(r=>college==='all'||r.collegeCode===college).map(r=>r.branchName))].sort();}
export function keaCollege(code:KeaCutoffRow['collegeCode']){return keaCutoffData.institutions.find(i=>i.code===code)!;}
