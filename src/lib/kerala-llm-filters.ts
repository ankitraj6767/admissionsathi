export const KERALA_LLM_PATH='/kerala-llm-historical-ranks';
export const KERALA_LLM_SOURCE='https://www.cee.kerala.gov.in/llm2026/list/lastrank_2.pdf';
export const KERALA_LLM_PORTAL='https://www.cee.kerala.gov.in/llm2026/last_rank';
export const KERALA_LLM_CATEGORIES=['SM','EZ','MU','BH','LA','DV','VK','BX','KN','KU','SC','ST','EW'] as const;
export const KERALA_LLM_COURSES=["LL.M", "Business Law", "Criminal Law & Constitutional Law", "Constitution Law", "Commercial Law", "LL.M Criminal Law, Criminology & Penology", "Criminal Law", "LLM in Administrative Law", "Maritime Law"] as const;
export type KeralaLlmCategory=(typeof KERALA_LLM_CATEGORIES)[number];
export type KeralaLlmCourse=(typeof KERALA_LLM_COURSES)[number];
export type KeralaLlmRow={id:string;course:KeralaLlmCourse;collegeCode:string;collegeName:string;typeCode:'G'|'S';category:KeralaLlmCategory;rankRaw:string;page:number;tableRow:number;tableColumn:number};
export type KeralaLlmFilters={course:KeralaLlmCourse;college:string;category:KeralaLlmCategory;typeCode:'all'|'G'|'S'};
export const DEFAULT_KERALA_LLM_FILTERS:KeralaLlmFilters={course:'LL.M',college:'all',category:'SM',typeCode:'all'};
export function filterKeralaLlmRows(rows:KeralaLlmRow[],f:KeralaLlmFilters){return rows.filter(r=>r.course===f.course&&r.category===f.category&&(f.college==='all'||r.collegeCode===f.college)&&(f.typeCode==='all'||r.typeCode===f.typeCode)).sort((a,b)=>a.collegeName.localeCompare(b.collegeName));}
export function keralaLlmColleges(rows:KeralaLlmRow[],course:KeralaLlmCourse,typeCode:KeralaLlmFilters['typeCode']){return [...new Map(rows.filter(r=>r.course===course&&(typeCode==='all'||r.typeCode===typeCode)).map(r=>[r.collegeCode,r.collegeName])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));}
type PackedCell=[number,number,number,0|1,string,number,number,number];
export type KeralaLlmPacked={colleges:Array<[string,string]>;cells:PackedCell[]};
export function packKeralaLlmRows(rows:KeralaLlmRow[]):KeralaLlmPacked{
 const colleges:Array<[string,string]>=[],indices=new Map<string,number>();
 const cells:PackedCell[]=rows.map(r=>{let n=indices.get(r.collegeCode);if(n===undefined){n=colleges.length;indices.set(r.collegeCode,n);colleges.push([r.collegeCode,r.collegeName]);}return [KERALA_LLM_COURSES.indexOf(r.course),n,KERALA_LLM_CATEGORIES.indexOf(r.category),r.typeCode==='G'?0:1,r.rankRaw,r.page,r.tableRow,r.tableColumn];});
 return {colleges,cells};
}
export function unpackKeralaLlmRows(data:KeralaLlmPacked):KeralaLlmRow[]{
 return data.cells.map(([c,i,k,t,rankRaw,page,tableRow,tableColumn])=>{const [collegeCode,collegeName]=data.colleges[i];return {id:[page,tableRow,tableColumn].join(':'),course:KERALA_LLM_COURSES[c],collegeCode,collegeName,typeCode:t===0?'G':'S',category:KERALA_LLM_CATEGORIES[k],rankRaw,page,tableRow,tableColumn};});
}
