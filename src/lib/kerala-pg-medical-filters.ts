export const KERALA_PG_MEDICAL_PATH='/kerala-pg-medical-historical-ranks';
export const KERALA_PG_MEDICAL_SOURCE='https://cee.kerala.gov.in/pgm2026/list/lastrank_p2.pdf';
export const KERALA_PG_MEDICAL_PORTAL='https://cee.kerala.gov.in/pgm2026/last_rank';
export const KERALA_PG_MEDICAL_CATEGORIES=['SM','EZ','MU','BH','LA','BX','KN','KU','SC','ST','EW'] as const;
export const KERALA_PG_MEDICAL_COURSES=["M D Anaesthesia", "M D Anatomy", "M D Biochemistry", "M D Community Medicine", "M D Emergency Medicine", "M S Otorhinolaryngology", "M D Family Medicine", "M D Forensic Medicine", "M D General Medicine", "M S General Surgery", "M D Microbiology", "MD Nuclear Medicine", "M S Obstetrics & Gynaecology", "M S Ophthalmology", "M S Orthopaedics", "M D Paediatrics", "M D Pharmacology", "M D Physical Medicine and Rehabilitation", "M D Psychiatry", "M D Pathology", "M D Physiology", "M D Radiodiagnosis", "M D Radiotherapy", "M D Respiratory Medicine", "M D Transfusion Medicine", "M D Dermatology Venereology & Leprosy", "Diploma in Clinical Pathology", "M D Geriatrics"] as const;
export type KeralaPgMedicalCategory=(typeof KERALA_PG_MEDICAL_CATEGORIES)[number];
export type KeralaPgMedicalCourse=(typeof KERALA_PG_MEDICAL_COURSES)[number];
export type KeralaPgMedicalRow={id:string;course:KeralaPgMedicalCourse;collegeCode:string;collegeName:string;typeCode:'G'|'S';category:KeralaPgMedicalCategory;rankRaw:string;page:number;tableRow:number;tableColumn:number};
export type KeralaPgMedicalFilters={course:KeralaPgMedicalCourse;college:string;category:KeralaPgMedicalCategory;typeCode:'all'|'G'|'S'};
export const DEFAULT_KERALA_PG_MEDICAL_FILTERS:KeralaPgMedicalFilters={course:'M D General Medicine',college:'all',category:'SM',typeCode:'all'};
export function filterKeralaPgMedicalRows(rows:KeralaPgMedicalRow[],f:KeralaPgMedicalFilters){return rows.filter(r=>r.course===f.course&&r.category===f.category&&(f.college==='all'||r.collegeCode===f.college)&&(f.typeCode==='all'||r.typeCode===f.typeCode)).sort((a,b)=>a.collegeName.localeCompare(b.collegeName));}
export function keralaPgMedicalColleges(rows:KeralaPgMedicalRow[],course:KeralaPgMedicalCourse,typeCode:KeralaPgMedicalFilters['typeCode']){return [...new Map(rows.filter(r=>r.course===course&&(typeCode==='all'||r.typeCode===typeCode)).map(r=>[r.collegeCode,r.collegeName])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));}
type PackedCell=[number,number,number,0|1,string,number,number,number];
export type KeralaPgMedicalPacked={colleges:Array<[string,string]>;cells:PackedCell[]};
export function packKeralaPgMedicalRows(rows:KeralaPgMedicalRow[]):KeralaPgMedicalPacked{
 const colleges:Array<[string,string]>=[],indices=new Map<string,number>();
 const cells:PackedCell[]=rows.map(r=>{let n=indices.get(r.collegeCode);if(n===undefined){n=colleges.length;indices.set(r.collegeCode,n);colleges.push([r.collegeCode,r.collegeName]);}return [KERALA_PG_MEDICAL_COURSES.indexOf(r.course),n,KERALA_PG_MEDICAL_CATEGORIES.indexOf(r.category),r.typeCode==='G'?0:1,r.rankRaw,r.page,r.tableRow,r.tableColumn];});
 return {colleges,cells};
}
export function unpackKeralaPgMedicalRows(data:KeralaPgMedicalPacked):KeralaPgMedicalRow[]{
 return data.cells.map(([c,i,k,t,rankRaw,page,tableRow,tableColumn])=>{const [collegeCode,collegeName]=data.colleges[i];return {id:[page,tableRow,tableColumn].join(':'),course:KERALA_PG_MEDICAL_COURSES[c],collegeCode,collegeName,typeCode:t===0?'G':'S',category:KERALA_PG_MEDICAL_CATEGORIES[k],rankRaw,page,tableRow,tableColumn};});
}
