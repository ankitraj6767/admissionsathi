import {z} from 'zod';
import source from '../../data/verified/mp-dte-2025-second-round-jee-ranks.json';
import {MP_DTE_SOURCE_CELLS} from './mp-dte-source-cells';
export const MP_DTE_PATH='/mp-dte-cutoffs';
export const MP_DTE_SOURCE='https://dte.mponline.gov.in/Portal/Services/OnlineCounselling/NW/Utilities/InitailizeCommonView.aspx?UserType=C&src=%2FQuick+Links%2FOnlineCounselling%2F2025%2FOPCL%2FBE%2FBE_SR_2025.pdf';
export const MP_DTE_PORTAL='https://dte.mponline.gov.in/';
const keys=z.enum(['DAVV','JEC','SGSITS']);
const identities={DAVV:['Institute of Engineering and Technology, DAVV, Indore (1996)','S.F.I.'],JEC:['Jabalpur Engineering College, Jabalpur, (JEC) (1947)','GOVT'],SGSITS:['Shri G.S. Institute of Technology & Science, Indore (M.P.) (1952)','AIDED']} as const;
const rank=z.string().regex(/^[1-9]\d*$/);
const record=z.object({institutionKey:keys,sourceRow:z.number().int().positive(),fw:z.enum(['N','Y']),branch:z.string().min(1),nationalPlayer:z.null(),openingRankRaw:rank,closingRankRaw:rank,eligibleCategory:z.string().min(1),allottedCategory:z.string().min(1),domicile:z.enum(['Y','N','AI']),totalAllotted:z.number().int().positive(),page:z.union([z.literal(13),z.literal(19),z.literal(54)])}).strict();
const schema=z.object({year:z.literal(2025),round:z.literal('Second round'),rankKind:z.literal('JEE MAIN COMMON MERIT RANK'),programme:z.literal('Bachelor of Technology'),publishedOn:z.literal('2025-07-21'),issuer:z.literal('Directorate of Technical Education, Madhya Pradesh'),reviewedOn:z.literal('2026-12-26'),source:z.literal(MP_DTE_SOURCE),institutions:z.array(z.object({key:keys,name:z.string(),type:z.string()}).strict()).length(3),records:z.array(record).length(Object.keys(MP_DTE_SOURCE_CELLS).length)}).strict();
export type MpDteCutoffRow=z.infer<typeof record>;
export function parseMpDteCutoffs(input:unknown){
    const result=schema.parse(input),seen=new Set<number>(),seenCodes=new Set<string>();
    for(const i of result.institutions){if(seenCodes.has(i.key)||identities[i.key].some((v,index)=>v!==[i.name,i.type][index]))throw new Error('Unverified source institution identity');seenCodes.add(i.key);}
    for(const r of result.records){
        const expected=MP_DTE_SOURCE_CELLS[String(r.sourceRow) as keyof typeof MP_DTE_SOURCE_CELLS],actual=[r.institutionKey,r.fw,r.branch,r.nationalPlayer,r.openingRankRaw,r.closingRankRaw,r.eligibleCategory,r.allottedCategory,r.domicile,r.totalAllotted,r.page];
        if(seen.has(r.sourceRow)||!expected||expected.some((v,index)=>v!==actual[index])||Number(r.openingRankRaw)>Number(r.closingRankRaw))throw new Error('Unverified opening and closing rank pair');
        seen.add(r.sourceRow);
    }
    return result;
}
export const mpDteCutoffData=parseMpDteCutoffs(source);
export type MpDteFilters={institution:'all'|MpDteCutoffRow['institutionKey'];branch:string;eligibleCategory:string;allottedCategory:string;domicile:MpDteCutoffRow['domicile'];fw:MpDteCutoffRow['fw']};
export const DEFAULT_MP_DTE_FILTERS:MpDteFilters={institution:'all',branch:'all',eligibleCategory:'UR/X/M',allottedCategory:'UR/X/OP',domicile:'Y',fw:'N'};
export function filterMpDteRows(rows:MpDteCutoffRow[],f:MpDteFilters){return rows.filter(r=>r.eligibleCategory===f.eligibleCategory&&r.allottedCategory===f.allottedCategory&&r.domicile===f.domicile&&r.fw===f.fw&&(f.institution==='all'||r.institutionKey===f.institution)&&(f.branch==='all'||r.branch===f.branch));}
export function mpDteOptions(rows:MpDteCutoffRow[],key:'branch'|'eligibleCategory'|'allottedCategory',institution:MpDteFilters['institution']='all'){return [...new Set(rows.filter(r=>institution==='all'||r.institutionKey===institution).map(r=>r[key]))].sort();}
export function mpDteInstitution(key:MpDteCutoffRow['institutionKey']){return mpDteCutoffData.institutions.find(i=>i.key===key)!;}
