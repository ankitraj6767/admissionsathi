import {z} from 'zod';
import source from '../../data/verified/ojee-btech-2025-opening-closing-ranks.json';
import {OJEE_SOURCE_CELLS} from './ojee-source-cells';
export const OJEE_PATH='/odisha-ojee-cutoffs';
export const OJEE_SOURCE='https://cdnbbsr.s3waas.gov.in/s36832a7b24bc06775d02b7406880b93fc/uploads/2026/05/202605181631301089.pdf';
export const OJEE_PORTAL='https://ojee.nic.in/document/opening-closing-ranks-btech-2025/';
export const OJEE_CATEGORIES=['General','EW','SC','ST'] as const;
export const OJEE_SEAT_TYPES=['Gender Neutral','Female Only'] as const;
export const OJEE_SPECIAL=['NO','TF'] as const;
const keys=z.enum(['BPUT','GCEKAH','GCEKEO']);
const identities={BPUT:'BIJU PATNAIK UNIVERSITY OF TECHNOLOGY, ROURKELA',GCEKAH:'Government College of Engineering , Kalahandi, Bhawanipatna',GCEKEO:'Government College of Engineering, Keonjhar'} as const;
const rank=z.string().regex(/^[1-9]\d*$/);
const record=z.object({institutionKey:keys,programme:z.string().min(1),category:z.enum(OJEE_CATEGORIES),seatType:z.enum(OJEE_SEAT_TYPES),openingRankRaw:rank,closingRankRaw:rank,quota:z.literal('HS'),catCode:z.enum(['OP','EW','SC','ST']),specialCategory:z.enum(OJEE_SPECIAL),page:z.number().int().min(1).max(3)}).strict();
const schema=z.object({year:z.literal(2025),round:z.literal('Not stated in source'),rankKind:z.literal('Opening & closing ranks (rank list not specified)'),issuer:z.literal('Odisha Joint Entrance Examination (OJEE)'),reviewedOn:z.literal('2026-12-26'),source:z.literal(OJEE_SOURCE),portal:z.literal(OJEE_PORTAL),institutions:z.array(z.object({key:keys,name:z.string()}).strict()).length(3),records:z.array(record).length(Object.keys(OJEE_SOURCE_CELLS).length)}).strict();
export type OjeeCutoffRow=z.infer<typeof record>;
export function parseOjeeCutoffs(input:unknown){
    const result=schema.parse(input),seen=new Set<string>(),seenCodes=new Set<string>();
    for(const i of result.institutions){if(seenCodes.has(i.key)||identities[i.key]!==i.name)throw new Error('Unverified source institution identity');seenCodes.add(i.key);}
    for(const r of result.records){
        const key=[r.institutionKey,r.programme,r.category,r.seatType,r.quota,r.catCode,r.specialCategory].join('|'),expected=OJEE_SOURCE_CELLS[key as keyof typeof OJEE_SOURCE_CELLS];
        if(seen.has(key)||!expected||expected[0]!==r.openingRankRaw||expected[1]!==r.closingRankRaw||expected[2]!==r.page||Number(r.openingRankRaw)>Number(r.closingRankRaw))throw new Error('Unverified opening and closing rank pair');
        seen.add(key);
    }
    return result;
}
export const ojeeCutoffData=parseOjeeCutoffs(source);
export type OjeeFilters={category:OjeeCutoffRow['category'];institution:'all'|OjeeCutoffRow['institutionKey'];programme:string;seatType:OjeeCutoffRow['seatType'];specialCategory:OjeeCutoffRow['specialCategory']};
export const DEFAULT_OJEE_FILTERS:OjeeFilters={category:'General',institution:'all',programme:'all',seatType:'Gender Neutral',specialCategory:'NO'};
export function filterOjeeRows(rows:OjeeCutoffRow[],f:OjeeFilters){return rows.filter(r=>r.category===f.category&&r.seatType===f.seatType&&r.specialCategory===f.specialCategory&&(f.institution==='all'||r.institutionKey===f.institution)&&(f.programme==='all'||r.programme===f.programme));}
export function ojeeProgrammes(rows:OjeeCutoffRow[],f:OjeeFilters){return [...new Set(rows.filter(r=>(f.institution==='all'||r.institutionKey===f.institution)&&r.specialCategory===f.specialCategory).map(r=>r.programme))].sort();}
export function ojeeInstitution(key:OjeeCutoffRow['institutionKey']){return ojeeCutoffData.institutions.find(i=>i.key===key)!;}
