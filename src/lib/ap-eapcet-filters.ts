import type {ApEapcetRow} from './ap-eapcet-cutoffs';
export type {ApEapcetRow};
export const AP_EAPCET_PATH='/ap-eapcet-cutoffs';
export const AP_EAPCET_SOURCE='https://apsche.ap.gov.in/Pdf/APEAMCET2024LASTRANKDETAILSNONSW.XLS';
export const AP_EAPCET_PORTAL='https://cets.apsche.ap.gov.in/EAPCET25/Eapcet/EAPCET_HomePage.aspx';
export const AP_EAPCET_COLUMNS=['OC_BOYS','OC_GIRLS','SC_BOYS','SC_GIRLS','ST_BOYS','ST_GIRLS','BCA_BOYS','BCA_GIRLS','BCB_BOYS','BCB_GIRLS','BCC_BOYS','BCC_GIRLS','BCD_BOYS','BCD_GIRLS','BCE_BOYS','BCE_GIRLS','OC_EWS_BOYS','OC_EWS_GIRLS'] as const;
export type ApEapcetFilters={college:'all'|ApEapcetRow['collegeCode'];branch:'all'|ApEapcetRow['branchCode'];admissionRegion:'all'|ApEapcetRow['admissionRegion'];categoryColumn:ApEapcetRow['categoryColumn']};
export const DEFAULT_AP_EAPCET_FILTERS:ApEapcetFilters={college:'all',branch:'all',admissionRegion:'all',categoryColumn:'OC_BOYS'};
export function filterApEapcetRows(rows:ApEapcetRow[],f:ApEapcetFilters){return rows.filter(r=>r.categoryColumn===f.categoryColumn&&(f.admissionRegion==='all'||r.admissionRegion===f.admissionRegion)&&(f.college==='all'||r.collegeCode===f.college)&&(f.branch==='all'||r.branchCode===f.branch));}
export function apEapcetBranches(rows:ApEapcetRow[],college:ApEapcetFilters['college']){return [...new Set(rows.filter(r=>college==='all'||r.collegeCode===college).map(r=>r.branchCode))].sort();}
export type ApEapcetPackedRow=[ApEapcetRow['collegeCode'], ApEapcetRow['branchCode'], ApEapcetRow['admissionRegion'], ApEapcetRow['categoryColumn'], ApEapcetRow['rankRaw'], ApEapcetRow['sheetRow'], ApEapcetRow['cell']];
export function packApEapcetRows(rows:ApEapcetRow[]):ApEapcetPackedRow[]{return rows.map(r=>[r.collegeCode,r.branchCode,r.admissionRegion,r.categoryColumn,r.rankRaw,r.sheetRow,r.cell]);}
export function unpackApEapcetRows(rows:ApEapcetPackedRow[]):ApEapcetRow[]{return rows.map(([collegeCode,branchCode,admissionRegion,categoryColumn,rankRaw,sheetRow,cell])=>({collegeCode,branchCode,admissionRegion,categoryColumn,rankRaw,sheetRow,cell}));}
export type ApEapcetPublicInstitution=Pick<(typeof import('./ap-eapcet-cutoffs').apEapcetData.institutions)[number],'code'|'name'|'place'|'institutionRegion'|'coedCode'>;
export function publicApEapcetInstitutions(institutions:ApEapcetPublicInstitution[]):ApEapcetPublicInstitution[]{return institutions.map(i=>({code:i.code,name:i.name,place:i.place,institutionRegion:i.institutionRegion,coedCode:i.coedCode}));}
