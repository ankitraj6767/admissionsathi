export const KERALA_PG_DENTAL_PATH='/kerala-pg-dental-historical-ranks';
export const KERALA_PG_DENTAL_SOURCE='https://cee.kerala.gov.in/mds2026/list/lastrank-p2.pdf';
export const KERALA_PG_DENTAL_PORTAL='https://cee.kerala.gov.in/mds2026/last_rank';
export const KERALA_PG_DENTAL_CATEGORIES=['SM','EZ','MU','BH','LA','DV','VK','BX','KN','KU','SC','ST','EW'] as const;
export const KERALA_PG_DENTAL_COURSES=["Conservative Dentistry and Endodontics", "Oral Medicine & Radiology", "Oral & Maxillo Facial Surgery", "Orthodontics and Dentofacial Orthopaedics", "Pedodontics and Preventive Dentistry", "Public Health Dentistry", "Oral Pathology & Microbiology", "Prosthodontics and Crown and Bridge", "Periodontology"] as const;
export type KeralaPgDentalCategory=(typeof KERALA_PG_DENTAL_CATEGORIES)[number];
export type KeralaPgDentalCourse=(typeof KERALA_PG_DENTAL_COURSES)[number];
export type KeralaPgDentalRow={id:string;course:KeralaPgDentalCourse;collegeCode:string;collegeName:string;typeCode:'G'|'S';category:KeralaPgDentalCategory;rankRaw:string;page:number;tableRow:number;tableColumn:number};
export type KeralaPgDentalFilters={course:KeralaPgDentalCourse;college:string;category:KeralaPgDentalCategory;typeCode:'all'|'G'|'S'};
export const DEFAULT_KERALA_PG_DENTAL_FILTERS:KeralaPgDentalFilters={course:'Conservative Dentistry and Endodontics',college:'all',category:'SM',typeCode:'all'};
export function filterKeralaPgDentalRows(rows:KeralaPgDentalRow[],f:KeralaPgDentalFilters){return rows.filter(r=>r.course===f.course&&r.category===f.category&&(f.college==='all'||r.collegeCode===f.college)&&(f.typeCode==='all'||r.typeCode===f.typeCode)).sort((a,b)=>a.collegeName.localeCompare(b.collegeName));}
export function keralaPgDentalColleges(rows:KeralaPgDentalRow[],course:KeralaPgDentalCourse,typeCode:KeralaPgDentalFilters['typeCode']){return [...new Map(rows.filter(r=>r.course===course&&(typeCode==='all'||r.typeCode===typeCode)).map(r=>[r.collegeCode,r.collegeName])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));}
type PackedCell=[number,number,number,0|1,string,number,number,number];
export type KeralaPgDentalPacked={colleges:Array<[string,string]>;cells:PackedCell[]};
export function packKeralaPgDentalRows(rows:KeralaPgDentalRow[]):KeralaPgDentalPacked{
 const colleges:Array<[string,string]>=[],indices=new Map<string,number>();
 const cells:PackedCell[]=rows.map(r=>{let n=indices.get(r.collegeCode);if(n===undefined){n=colleges.length;indices.set(r.collegeCode,n);colleges.push([r.collegeCode,r.collegeName]);}return [KERALA_PG_DENTAL_COURSES.indexOf(r.course),n,KERALA_PG_DENTAL_CATEGORIES.indexOf(r.category),r.typeCode==='G'?0:1,r.rankRaw,r.page,r.tableRow,r.tableColumn];});
 return {colleges,cells};
}
export function unpackKeralaPgDentalRows(data:KeralaPgDentalPacked):KeralaPgDentalRow[]{
 return data.cells.map(([c,i,k,t,rankRaw,page,tableRow,tableColumn])=>{const [collegeCode,collegeName]=data.colleges[i];return {id:[page,tableRow,tableColumn].join(':'),course:KERALA_PG_DENTAL_COURSES[c],collegeCode,collegeName,typeCode:t===0?'G':'S',category:KERALA_PG_DENTAL_CATEGORIES[k],rankRaw,page,tableRow,tableColumn};});
}
