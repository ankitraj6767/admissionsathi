export const KERALA_AYUSH_ALLIED_PATH='/kerala-ayush-allied-historical-ranks';
export const KERALA_AYUSH_ALLIED_SOURCE='https://cee.kerala.gov.in/keam2026/list/lastrank/p14_lrank.pdf';
export const KERALA_AYUSH_ALLIED_PORTAL='https://cee.kerala.gov.in/keam2026/last_rank';
export const KERALA_AYUSH_ALLIED_ALLOTMENT='https://www.cee.kerala.gov.in/keam2026/noti_view/308/Upload1';
export const KERALA_AYUSH_ALLIED_RANK_CONTEXT='https://cee.kerala.gov.in/keamonline2026/noti_view/194/Upload1';
export const KERALA_AYUSH_ALLIED_CATEGORIES=['SM','EZ','MU','BH','LA','DV','VK','BX','KN','KU','SC','ST','EW'] as const;
export type KeralaAyushAlliedCategory=(typeof KERALA_AYUSH_ALLIED_CATEGORIES)[number];
export const KERALA_AYUSH_ALLIED_COURSES=["B.Sc. (Hons.) Agriculture", "B.Sc. Fisheries", "BAMS", "B.Sc. (Hons.) Co-operation & Banking", "BHMS", "B.Tech Biotechnology", "B.Sc (Hons.) Climate change and Environmental Science", "B.Sc. Forestry", "B.Sc. (Hons.) Horticulture", "B.Sc -M.Sc (Integrated Biology)", "B.Sc -M.Sc (Integrated Microbiology)", "BSMS", "BUMS"] as const;
export type KeralaAyushAlliedCourse=(typeof KERALA_AYUSH_ALLIED_COURSES)[number];
export type KeralaAyushAlliedRow={id:string;course:KeralaAyushAlliedCourse;collegeCode:string;collegeName:string;typeCode:'G'|'S';category:KeralaAyushAlliedCategory;rankRaw:string;page:number;tableRow:number;tableColumn:number};
export type KeralaAyushAlliedFilters={course:KeralaAyushAlliedCourse;typeCode:'G'|'S';college:string;category:KeralaAyushAlliedCategory};
export const DEFAULT_KERALA_AYUSH_ALLIED_FILTERS:KeralaAyushAlliedFilters={course:'BAMS',typeCode:'G',college:'all',category:'SM'};
export function filterKeralaAyushAlliedRows(rows:KeralaAyushAlliedRow[],f:KeralaAyushAlliedFilters){return rows.filter(r=>r.course===f.course&&r.typeCode===f.typeCode&&r.category===f.category&&(f.college==='all'||r.collegeCode===f.college)).sort((a,b)=>a.collegeName.localeCompare(b.collegeName));}
export function keralaAyushAlliedColleges(rows:KeralaAyushAlliedRow[],course:KeralaAyushAlliedCourse,typeCode:KeralaAyushAlliedFilters['typeCode']){return [...new Map(rows.filter(r=>r.course===course&&r.typeCode===typeCode).map(r=>[r.collegeCode,r.collegeName])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));}
export type KeralaAyushAlliedPackedRow=[string,KeralaAyushAlliedCourse,string,string,'G'|'S',KeralaAyushAlliedCategory,string,number,number,number];
export function packKeralaAyushAlliedRows(rows:KeralaAyushAlliedRow[]):KeralaAyushAlliedPackedRow[]{return rows.map(r=>[r.id,r.course,r.collegeCode,r.collegeName,r.typeCode,r.category,r.rankRaw,r.page,r.tableRow,r.tableColumn]);}
export function unpackKeralaAyushAlliedRows(rows:KeralaAyushAlliedPackedRow[]):KeralaAyushAlliedRow[]{return rows.map(([id,course,collegeCode,collegeName,typeCode,category,rankRaw,page,tableRow,tableColumn])=>({id,course,collegeCode,collegeName,typeCode,category,rankRaw,page,tableRow,tableColumn}));}
export function keralaAyushAlliedTypes(rows:KeralaAyushAlliedRow[],course:KeralaAyushAlliedCourse){return [...new Set(rows.filter(r=>r.course===course).map(r=>r.typeCode))].sort();}
