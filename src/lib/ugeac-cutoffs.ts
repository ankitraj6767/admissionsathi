import {z} from 'zod';
import source from '../../data/verified/bihar-ugeac-2025-combined-round1-2-ranks.json';
import {UGEAC_SOURCE_CELLS} from './ugeac-source-cells';
export const UGEAC_PATH='/bihar-ugeac-cutoffs';
export const UGEAC_SOURCE='https://bceceboard.bihar.gov.in/pdf_Web/UGEAC2025_SCOFF.pdf';
export const UGEAC_PORTAL='https://bceceboard.bihar.gov.in/';
export const UGEAC_CATEGORIES=['UR','E-UR','ST','SC','EWS','EBC','BC'] as const;
export const UGEAC_SEAT_TYPES=['General','Female'] as const;
const keys=z.enum(['BAK','BHA','MAD']);
const identities={BAK:'B.C.E. BAKHTIYARPUR',BHA:'B.C.E. BHAGALPUR',MAD:'B.P.M.C.E. MADHEPURA'} as const;
const rank=z.string().regex(/^[1-9]\d*$/);
const record=z.object({institutionKey:keys,course:z.string().min(1),category:z.enum(UGEAC_CATEGORIES),seatType:z.enum(UGEAC_SEAT_TYPES),rankColumn:z.enum(['UR','CAT']),openingRankRaw:rank,closingRankRaw:rank,page:z.number().int().min(1).max(4)}).strict();
const schema=z.object({year:z.literal(2025),round:z.literal('Combined first and second round'),issuer:z.literal('Bihar Combined Entrance Competitive Examination Board'),reviewedOn:z.literal('2026-12-26'),source:z.literal(UGEAC_SOURCE),institutions:z.array(z.object({key:keys,name:z.string()}).strict()).length(3),records:z.array(record).length(Object.keys(UGEAC_SOURCE_CELLS).length)}).strict();
export type UgeacCutoffRow=z.infer<typeof record>;
export function parseUgeacCutoffs(input:unknown){
    const result=schema.parse(input),seen=new Set<string>(),seenCodes=new Set<string>();
    for(const i of result.institutions){if(seenCodes.has(i.key)||identities[i.key]!==i.name)throw new Error('Unverified source institution identity');seenCodes.add(i.key);}
    for(const r of result.records){
        const key=[r.institutionKey,r.course,r.seatType,r.category,r.rankColumn].join('|'),expected=UGEAC_SOURCE_CELLS[key as keyof typeof UGEAC_SOURCE_CELLS];
        if(seen.has(key)||!expected||expected[0]!==r.openingRankRaw||expected[1]!==r.closingRankRaw||expected[2]!==r.page||Number(r.openingRankRaw)>Number(r.closingRankRaw))throw new Error('Unverified opening and closing rank pair');
        seen.add(key);
    }
    return result;
}
export const ugeacCutoffData=parseUgeacCutoffs(source);
export type UgeacFilters={category:UgeacCutoffRow['category'];institution:'all'|UgeacCutoffRow['institutionKey'];course:string;seatType:UgeacCutoffRow['seatType']};
export const DEFAULT_UGEAC_FILTERS:UgeacFilters={category:'UR',institution:'all',course:'all',seatType:'General'};
export function filterUgeacRows(rows:UgeacCutoffRow[],f:UgeacFilters){return rows.filter(r=>r.category===f.category&&r.seatType===f.seatType&&(f.institution==='all'||r.institutionKey===f.institution)&&(f.course==='all'||r.course===f.course));}
export function ugeacCourses(rows:UgeacCutoffRow[],f:UgeacFilters){return [...new Set(rows.filter(r=>f.institution==='all'||r.institutionKey===f.institution).map(r=>r.course))].sort();}
export function ugeacInstitution(key:UgeacCutoffRow['institutionKey']){return ugeacCutoffData.institutions.find(i=>i.key===key)!;}
