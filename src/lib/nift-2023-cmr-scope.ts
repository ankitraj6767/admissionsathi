export const NIFT_2023_PATH='/nift-2023-historical-cmr';
export const NIFT_2023_PAGE_SIZE=24;
export const NIFT_2023_COURSES=['Accessory Design','Apparel Production','Fashion Communication','Fashion Design','Knitwear Design','Leather Design','Master of Design','Master of Fashion Management','Master of Fashion Technology','Textile Design'] as const;
export type Nift2023Course=typeof NIFT_2023_COURSES[number];
export const NIFT_2023_COUNTS:Record<Nift2023Course,number>={'Accessory Design':85,'Apparel Production':50,'Fashion Communication':122,'Fashion Design':131,'Knitwear Design':47,'Leather Design':18,'Master of Design':46,'Master of Fashion Management':85,'Master of Fashion Technology':6,'Textile Design':94};
export type Nift2023Scope={course:Nift2023Course,page:number};
export type Nift2023Row=readonly [page:number,row:number,course:Nift2023Course,campus:string,category:string,opening:number,closing:number];
export function parseNift2023Scope(q:Record<string,string|string[]|undefined>):Nift2023Scope|null{
 if(Object.keys(q).length===0)return {course:'Fashion Design',page:1};
 if(Object.keys(q).length!==2||typeof q.course!=='string'||typeof q.page!=='string'||!NIFT_2023_COURSES.includes(q.course as Nift2023Course)||! /^[1-9]$/.test(q.page))return null;
 const course=q.course as Nift2023Course,page=Number(q.page);
 return page<=Math.ceil(NIFT_2023_COUNTS[course]/NIFT_2023_PAGE_SIZE)?{course,page}:null;
}
export function nift2023Href(s:Nift2023Scope){return NIFT_2023_PATH+'?course='+encodeURIComponent(s.course)+'&page='+s.page;}
