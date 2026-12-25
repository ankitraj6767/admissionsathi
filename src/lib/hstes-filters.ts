import type {HstesRow} from './hstes-cutoffs';
export type {HstesRow};
export const HSTES_PATH='/haryana-hstes-cutoffs';
export const HSTES_SOURCE='https://techadmissionshry.gov.in/instwisemockrankcutoff.aspx';
export const HSTES_YEAR_EVIDENCE='https://hstes.org.in/BtechBarchImpInstructions';
export type HstesFilters={college:'all'|HstesRow['collegeCode'];branch:string;coNo:HstesRow['coNo'];categoryColumn:string};
export const DEFAULT_HSTES_FILTERS:HstesFilters={college:'all',branch:'all',coNo:'1',categoryColumn:'HOGC'};
export function filterHstesRows(rows:HstesRow[],f:HstesFilters){return rows.filter(r=>r.categoryColumn===f.categoryColumn&&r.coNo===f.coNo&&(f.college==='all'||r.collegeCode===f.college)&&(f.branch==='all'||r.branch===f.branch));}
export function hstesBranches(rows:HstesRow[],college:HstesFilters['college']){return [...new Set(rows.filter(r=>college==='all'||r.collegeCode===college).map(r=>r.branch))].sort();}
export type HstesPackedRow=[HstesRow['collegeCode'], HstesRow['branch'], HstesRow['sourceBranchCell'], HstesRow['coNo'], HstesRow['categoryColumn'], HstesRow['minRankRaw'], HstesRow['maxRankRaw'], HstesRow['tableRow'], HstesRow['minHeader'], HstesRow['maxHeader']];
export function packHstesRows(rows:HstesRow[]):HstesPackedRow[]{return rows.map(r=>[r.collegeCode,r.branch,r.sourceBranchCell,r.coNo,r.categoryColumn,r.minRankRaw,r.maxRankRaw,r.tableRow,r.minHeader,r.maxHeader]);}
export function unpackHstesRows(rows:HstesPackedRow[]):HstesRow[]{return rows.map(([collegeCode,branch,sourceBranchCell,coNo,categoryColumn,minRankRaw,maxRankRaw,tableRow,minHeader,maxHeader])=>({collegeCode,branch,sourceBranchCell,coNo,categoryColumn,minRankRaw,maxRankRaw,tableRow,minHeader,maxHeader}));}
export type HstesPublicInstitution=Pick<(typeof import('./hstes-cutoffs').hstesData.institutions)[number],'code'|'name'>;
export function publicHstesInstitutions(institutions:HstesPublicInstitution[]):HstesPublicInstitution[]{return institutions.map(i=>({code:i.code,name:i.name}));}
