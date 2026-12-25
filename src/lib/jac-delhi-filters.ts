import type {JacDelhiRow} from './jac-delhi-cutoffs';
export type {JacDelhiRow};
export const JAC_DELHI_PATH='/jac-delhi-cutoffs';
export const JAC_DELHI_PORTAL='https://jacdelhi.admissions.nic.in/or-cr/page/2/';
export type JacDelhiFilters={college:'all'|JacDelhiRow['collegeCode'];region:JacDelhiRow['region'];branch:string;categoryCode:string};
export const DEFAULT_JAC_DELHI_FILTERS:JacDelhiFilters={college:'all',region:'Delhi Region',branch:'all',categoryCode:'GNGND'};
export function filterJacDelhiRows(rows:JacDelhiRow[],f:JacDelhiFilters){return rows.filter(r=>r.categoryCode===f.categoryCode&&r.region===f.region&&(f.college==='all'||r.collegeCode===f.college)&&(f.branch==='all'||r.branch===f.branch));}
export function jacDelhiCategories(rows:JacDelhiRow[],region:JacDelhiFilters['region']){return [...new Set(rows.filter(r=>r.region===region).map(r=>r.categoryCode))].sort();}
export function jacDelhiBranches(rows:JacDelhiRow[],college:JacDelhiFilters['college']){return [...new Map(rows.filter(r=>college==='all'||r.collegeCode===college).map(r=>[r.branch,r.programme])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));}
export type JacDelhiPackedRow=[JacDelhiRow['collegeCode'], JacDelhiRow['region'], JacDelhiRow['branch'], JacDelhiRow['programme'], JacDelhiRow['campus'], JacDelhiRow['categoryCode'], JacDelhiRow['rankRaw'], JacDelhiRow['page'], JacDelhiRow['tableRow'], JacDelhiRow['tableColumn']];
export function packJacDelhiRows(rows:JacDelhiRow[]):JacDelhiPackedRow[]{return rows.map(r=>[r.collegeCode,r.region,r.branch,r.programme,r.campus,r.categoryCode,r.rankRaw,r.page,r.tableRow,r.tableColumn]);}
export function unpackJacDelhiRows(rows:JacDelhiPackedRow[]):JacDelhiRow[]{return rows.map(([collegeCode,region,branch,programme,campus,categoryCode,rankRaw,page,tableRow,tableColumn])=>({collegeCode,region,branch,programme,campus,categoryCode,rankRaw,page,tableRow,tableColumn}));}
export type JacDelhiPublicInstitution=Pick<(typeof import('./jac-delhi-cutoffs').jacDelhiData.institutions)[number],'code'|'name'|'source'|'rankKind'>;
export function publicJacDelhiInstitutions(institutions:JacDelhiPublicInstitution[]):JacDelhiPublicInstitution[]{return institutions.map(i=>({code:i.code,name:i.name,source:i.source,rankKind:i.rankKind}));}
