import {z} from 'zod';
import source from '../../data/verified/ap-eapcet-2024-mpc-last-ranks.json';
import {AP_EAPCET_SOURCE_CELLS} from './ap-eapcet-source-cells';
export const AP_EAPCET_PATH='/ap-eapcet-cutoffs';
export const AP_EAPCET_SOURCE='https://apsche.ap.gov.in/Pdf/APEAMCET2024LASTRANKDETAILSNONSW.XLS';
export const AP_EAPCET_PORTAL='https://cets.apsche.ap.gov.in/EAPCET25/Eapcet/EAPCET_HomePage.aspx';
export const AP_EAPCET_COLUMNS=['OC_BOYS','OC_GIRLS','SC_BOYS','SC_GIRLS','ST_BOYS','ST_GIRLS','BCA_BOYS','BCA_GIRLS','BCB_BOYS','BCB_GIRLS','BCC_BOYS','BCC_GIRLS','BCD_BOYS','BCD_GIRLS','BCE_BOYS','BCE_GIRLS','OC_EWS_BOYS','OC_EWS_GIRLS'] as const;
const identities={
    JNTK:['JNTUK COLLEGE OF ENGG. KAKINADA','UNIV','AU','EG','KAKINADA','COED'],
    RVJC:['R V R AND J C COLLEGE OF ENGINEERING','PVT','AU','GTR','GUNTUR','COED'],
    GMRI:['G M R INSTITUTE OF TECHNOLOGY','PVT','AU','SKL','RAJAM','COED'],
    AUCE:['A U COLLEGE OF ENGG. VISAKHAPATNAM','UNIV','AU','VSP','VISAKHAPATNAM','COED'],
    GVPE:['GAYATHRI VIDYA PARISHAD COLL. OF ENGINEERING','PVT','AU','VSP','VISAKHAPATNAM','COED'],
    GVPW:['GAYATHRI VIDYA PARISHAD COLL OF ENGG FOR WOMEN','PVT','AU','VSP','VISAKHAPATNAM','GIRLS'],
    JNTA:['JNTUA COLLEGE OF ENGG. ANANTAPURAMU','UNIV','SVU','ATP','ANANTAPURAMU','COED'],
    SVUC:['S V U COLLEGE OF ENGG. TIRUPATHI','UNIV','SVU','CTR','TIRUPATHI','COED'],
} as const;
const codes=z.enum(['JNTK','RVJC','GMRI','AUCE','GVPE','GVPW','JNTA','SVUC']);
const record=z.object({collegeCode:codes,branchCode:z.enum(['CSE','ECE','EEE','CIV','MEC']),admissionRegion:z.enum(['AU','SVU']),categoryColumn:z.enum(AP_EAPCET_COLUMNS),rankRaw:z.string().regex(/^[1-9]\d*$/),sheetRow:z.number().int().min(3).max(1570),cell:z.string().regex(/^[A-Z]{1,2}[1-9]\d*$/)}).strict();
const schema=z.object({year:z.literal(2024),stream:z.literal('M P C STREAM'),phase:z.literal('End of web counselling; specific round not stated'),rankKind:z.literal('Last rank details'),issuer:z.literal('Andhra Pradesh State Council of Higher Education'),reviewedOn:z.literal('2026-12-26'),source:z.literal(AP_EAPCET_SOURCE),portal:z.literal(AP_EAPCET_PORTAL),sourceSha256:z.literal('4b216e35375320f0c97a640e67ec6e568e149420e5adb8bf4729e4b07cd363a8'),sheetName:z.literal('APEAMCET2024LASTRANKDETAILSNONS'),institutions:z.array(z.object({code:codes,name:z.string(),type:z.enum(['UNIV','PVT']),institutionRegion:z.enum(['AU','SVU']),districtCode:z.string(),place:z.string(),coedCode:z.enum(['COED','GIRLS'])}).strict()).length(8),records:z.array(record).length(Object.keys(AP_EAPCET_SOURCE_CELLS).length)}).strict();
export type ApEapcetRow=z.infer<typeof record>;
export function parseApEapcetCutoffs(input:unknown){
    const result=schema.parse(input),seen=new Set<string>(),seenCodes=new Set<string>();
    for(const i of result.institutions){if(seenCodes.has(i.code)||identities[i.code].some((v,index)=>v!==[i.name,i.type,i.institutionRegion,i.districtCode,i.place,i.coedCode][index]))throw new Error('Unverified source institution identity');seenCodes.add(i.code);}
    for(const r of result.records){const expected=AP_EAPCET_SOURCE_CELLS[r.cell as keyof typeof AP_EAPCET_SOURCE_CELLS],actual=[r.collegeCode,r.branchCode,r.admissionRegion,r.categoryColumn,r.rankRaw,r.sheetRow];if(seen.has(r.cell)||!expected||expected.some((v,index)=>v!==actual[index]))throw new Error('Unverified source rank cell');seen.add(r.cell);}
    return result;
}
export const apEapcetData=parseApEapcetCutoffs(source);
export type ApEapcetFilters={college:'all'|ApEapcetRow['collegeCode'];branch:'all'|ApEapcetRow['branchCode'];admissionRegion:'all'|ApEapcetRow['admissionRegion'];categoryColumn:ApEapcetRow['categoryColumn']};
export const DEFAULT_AP_EAPCET_FILTERS:ApEapcetFilters={college:'all',branch:'all',admissionRegion:'all',categoryColumn:'OC_BOYS'};
export function filterApEapcetRows(rows:ApEapcetRow[],f:ApEapcetFilters){return rows.filter(r=>r.categoryColumn===f.categoryColumn&&(f.admissionRegion==='all'||r.admissionRegion===f.admissionRegion)&&(f.college==='all'||r.collegeCode===f.college)&&(f.branch==='all'||r.branchCode===f.branch));}
export function apEapcetBranches(rows:ApEapcetRow[],college:ApEapcetFilters['college']){return [...new Set(rows.filter(r=>college==='all'||r.collegeCode===college).map(r=>r.branchCode))].sort();}
export function apEapcetCollege(code:ApEapcetRow['collegeCode']){return apEapcetData.institutions.find(i=>i.code===code)!;}
