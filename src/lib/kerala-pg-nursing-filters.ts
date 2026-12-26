export const KERALA_PG_NURSING_PATH='/kerala-pg-nursing-historical-ranks';
export const KERALA_PG_NURSING_SOURCE='https://cee.kerala.gov.in/pgn2026/list/p2_lrank.pdf';
export const KERALA_PG_NURSING_PORTAL='https://cee.kerala.gov.in/pgn2026/last_rank';
export const KERALA_PG_NURSING_CATEGORIES=['SM','EZ','MU','BH','LA','BX','KU','SC','ST','EW'] as const;
export const KERALA_PG_NURSING_COURSES=["Child Health Nursing (Paediatric Nursing)", "Community Health Nursing", "Mental Health Nursing (Psychiatric Nursing)", "Medical Surgical Nursing", "Obstetrics & Gynaaecology Nursing"] as const;
export type KeralaPgNursingCategory=(typeof KERALA_PG_NURSING_CATEGORIES)[number];
export type KeralaPgNursingCourse=(typeof KERALA_PG_NURSING_COURSES)[number];
export type KeralaPgNursingRow={id:string;course:KeralaPgNursingCourse;collegeCode:string;collegeName:string;typeCode:'G'|'S';category:KeralaPgNursingCategory;rankRaw:string;page:number;tableRow:number;tableColumn:number};
export type KeralaPgNursingFilters={course:KeralaPgNursingCourse;college:string;category:KeralaPgNursingCategory;typeCode:'all'|'G'|'S'};
export const DEFAULT_KERALA_PG_NURSING_FILTERS:KeralaPgNursingFilters={course:'Medical Surgical Nursing',college:'all',category:'SM',typeCode:'all'};
export function filterKeralaPgNursingRows(rows:KeralaPgNursingRow[],f:KeralaPgNursingFilters){return rows.filter(r=>r.course===f.course&&r.category===f.category&&(f.college==='all'||r.collegeCode===f.college)&&(f.typeCode==='all'||r.typeCode===f.typeCode)).sort((a,b)=>a.collegeName.localeCompare(b.collegeName));}
export function keralaPgNursingColleges(rows:KeralaPgNursingRow[],course:KeralaPgNursingCourse,typeCode:KeralaPgNursingFilters['typeCode']){return [...new Map(rows.filter(r=>r.course===course&&(typeCode==='all'||r.typeCode===typeCode)).map(r=>[r.collegeCode,r.collegeName])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));}
type PackedCell=[number,number,number,0|1,string,number,number,number];
export type KeralaPgNursingPacked={colleges:Array<[string,string]>;cells:PackedCell[]};
export function packKeralaPgNursingRows(rows:KeralaPgNursingRow[]):KeralaPgNursingPacked{
 const colleges:Array<[string,string]>=[],indices=new Map<string,number>();
 const cells:PackedCell[]=rows.map(r=>{let n=indices.get(r.collegeCode);if(n===undefined){n=colleges.length;indices.set(r.collegeCode,n);colleges.push([r.collegeCode,r.collegeName]);}return [KERALA_PG_NURSING_COURSES.indexOf(r.course),n,KERALA_PG_NURSING_CATEGORIES.indexOf(r.category),r.typeCode==='G'?0:1,r.rankRaw,r.page,r.tableRow,r.tableColumn];});
 return {colleges,cells};
}
export function unpackKeralaPgNursingRows(data:KeralaPgNursingPacked):KeralaPgNursingRow[]{
 return data.cells.map(([c,i,k,t,rankRaw,page,tableRow,tableColumn])=>{const [collegeCode,collegeName]=data.colleges[i];return {id:[page,tableRow,tableColumn].join(':'),course:KERALA_PG_NURSING_COURSES[c],collegeCode,collegeName,typeCode:t===0?'G':'S',category:KERALA_PG_NURSING_CATEGORIES[k],rankRaw,page,tableRow,tableColumn};});
}
