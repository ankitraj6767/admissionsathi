import {z} from 'zod';
import source from '../../data/verified/chhattisgarh-dte-2026-round2-ranks.json';
import {CG_DTE_SOURCE_CELLS} from './cg-dte-source-cells';
export const CG_DTE_PATH='/chhattisgarh-dte-cutoffs';
export const CG_DTE_SOURCE='https://cdnbbsr.s3waas.gov.in/s32eefd571ad72f6712a22e6f6636f0b4c/uploads/2026/07/20260725607838794.pdf';
export const CG_DTE_PORTAL='https://cgdte.admissions.nic.in/opening-and-closing-ranks/';
export const CG_DTE_CATEGORIES=['Open','OBC','SC','ST'] as const;
export const CG_DTE_GENDERS=['Both','Female'] as const;
export const CG_DTE_SUBCATEGORIES=['NO','EX'] as const;
const keys=z.enum(['ANJ','BITR','BITD','CIPET','CSIT','CGIT']);
const identities={ANJ:'Anjaneya University, Raipur',BITR:'BHILAI INSTITUTE OF TECHNOLOGY RAIPUR',BITD:'Bhilai Institute of Technology, Bhilai House, Durg',CIPET:'Central Institute of Petrochemicals Engineering & Technology, Raipur',CSIT:'Chhatrapati Shivaji Institute of Technology, Durg',CGIT:'CHHATTISGARH INSTITUTE OF TECHNOLOGY (CGIT), JAGDALPUR, BASTAR'} as const;
const rank=z.string().regex(/^[1-9]\d*$/);
const record=z.object({institutionKey:keys,programme:z.string().min(1),quota:z.literal('State Quota'),allottedCategory:z.enum(CG_DTE_CATEGORIES),allottedSubcategory:z.enum(CG_DTE_SUBCATEGORIES),allottedGender:z.enum(CG_DTE_GENDERS),openingRankRaw:rank,closingRankRaw:rank,page:z.number().int().min(1).max(7)}).strict();
const schema=z.object({year:z.literal(2026),session:z.literal('2026-27'),round:z.literal('Round 2'),rankKind:z.literal('State opening and closing rank'),issuer:z.literal('Chhattisgarh Directorate of Technical Education'),reviewedOn:z.literal('2026-12-26'),source:z.literal(CG_DTE_SOURCE),portal:z.literal(CG_DTE_PORTAL),institutions:z.array(z.object({key:keys,name:z.string()}).strict()).length(6),records:z.array(record).length(Object.keys(CG_DTE_SOURCE_CELLS).length)}).strict();
export type CgDteRow=z.infer<typeof record>;
export function parseCgDteCutoffs(input:unknown){
    const result=schema.parse(input),seen=new Set<string>(),seenCodes=new Set<string>();
    for(const i of result.institutions){if(seenCodes.has(i.key)||identities[i.key]!==i.name)throw new Error('Unverified source institution identity');seenCodes.add(i.key);}
    for(const r of result.records){
        const key=[r.institutionKey,r.programme,r.quota,r.allottedCategory,r.allottedSubcategory,r.allottedGender].join('|'),expected=CG_DTE_SOURCE_CELLS[key as keyof typeof CG_DTE_SOURCE_CELLS];
        if(seen.has(key)||!expected||expected[0]!==r.openingRankRaw||expected[1]!==r.closingRankRaw||expected[2]!==r.page||Number(r.openingRankRaw)>Number(r.closingRankRaw))throw new Error('Unverified opening and closing rank pair');
        seen.add(key);
    }
    return result;
}
export const cgDteData=parseCgDteCutoffs(source);
export type CgDteFilters={allottedCategory:CgDteRow['allottedCategory'];institution:'all'|CgDteRow['institutionKey'];programme:string;allottedGender:CgDteRow['allottedGender'];allottedSubcategory:CgDteRow['allottedSubcategory']};
export const DEFAULT_CG_DTE_FILTERS:CgDteFilters={allottedCategory:'Open',institution:'all',programme:'all',allottedGender:'Both',allottedSubcategory:'NO'};
export function filterCgDteRows(rows:CgDteRow[],f:CgDteFilters){return rows.filter(r=>r.allottedCategory===f.allottedCategory&&r.allottedGender===f.allottedGender&&r.allottedSubcategory===f.allottedSubcategory&&(f.institution==='all'||r.institutionKey===f.institution)&&(f.programme==='all'||r.programme===f.programme));}
export function cgDteProgrammes(rows:CgDteRow[],f:CgDteFilters){return [...new Set(rows.filter(r=>(f.institution==='all'||r.institutionKey===f.institution)&&r.allottedSubcategory===f.allottedSubcategory).map(r=>r.programme))].sort();}
export function cgDteInstitution(key:CgDteRow['institutionKey']){return cgDteData.institutions.find(i=>i.key===key)!;}
