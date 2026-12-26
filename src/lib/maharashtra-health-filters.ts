export const MAHARASHTRA_HEALTH_PATH='/maharashtra-health-historical-cutoffs';
export const MAHARASHTRA_HEALTH_SOURCE='https://cetcell.mahacet.org/wp-content/uploads/2026/06/FirstLst-UG.pdf';
export const MAHARASHTRA_HEALTH_PORTAL='https://cetcell.mahacet.org/notices/page/7/';
export const MAHARASHTRA_HEALTH_CATEGORIES=['SC','ST','VJ','NT1','NT2','NT3','OBC','SEBC','EWS','OPEN'] as const;
export const MAHARASHTRA_HEALTH_COURSES=['M.B.B.S.','B.D.S.','B.A.M.S.'] as const;
export type MaharashtraHealthCategory=(typeof MAHARASHTRA_HEALTH_CATEGORIES)[number];
export type MaharashtraHealthCourse=(typeof MAHARASHTRA_HEALTH_COURSES)[number];
export type MaharashtraHealthRow={id:string;course:MaharashtraHealthCourse;collegeCode:string;collegeName:string;collegeType:'GOVERNMENT/AIDED COLLEGES';category:MaharashtraHealthCategory;firstAirRaw:string;lastAirRaw:string;firstMarksRaw:string;lastMarksRaw:string;page:number;sourceSerial:number;firstColumn:number;lastColumn:number};
export type MaharashtraHealthFilters={course:MaharashtraHealthCourse;college:string;category:MaharashtraHealthCategory};
export const DEFAULT_MAHARASHTRA_HEALTH_FILTERS:MaharashtraHealthFilters={course:'M.B.B.S.',college:'all',category:'OPEN'};
export function filterMaharashtraHealthRows(rows:MaharashtraHealthRow[],f:MaharashtraHealthFilters){return rows.filter(r=>r.course===f.course&&r.category===f.category&&(f.college==='all'||r.collegeCode===f.college)).sort((a,b)=>a.collegeName.localeCompare(b.collegeName));}
export function maharashtraHealthColleges(rows:MaharashtraHealthRow[],course:MaharashtraHealthCourse){return [...new Map(rows.filter(r=>r.course===course).map(r=>[r.collegeCode,r.collegeName])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));}
export type MaharashtraHealthPackedRow=[string,MaharashtraHealthCourse,string,string,'GOVERNMENT/AIDED COLLEGES',MaharashtraHealthCategory,string,string,string,string,number,number,number,number];
export function packMaharashtraHealthRows(rows:MaharashtraHealthRow[]):MaharashtraHealthPackedRow[]{return rows.map(r=>[r.id,r.course,r.collegeCode,r.collegeName,r.collegeType,r.category,r.firstAirRaw,r.lastAirRaw,r.firstMarksRaw,r.lastMarksRaw,r.page,r.sourceSerial,r.firstColumn,r.lastColumn]);}
export function unpackMaharashtraHealthRows(rows:MaharashtraHealthPackedRow[]):MaharashtraHealthRow[]{return rows.map(([id,course,collegeCode,collegeName,collegeType,category,firstAirRaw,lastAirRaw,firstMarksRaw,lastMarksRaw,page,sourceSerial,firstColumn,lastColumn])=>({id,course,collegeCode,collegeName,collegeType,category,firstAirRaw,lastAirRaw,firstMarksRaw,lastMarksRaw,page,sourceSerial,firstColumn,lastColumn}));}
