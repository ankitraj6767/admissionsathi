export const ICAR_AP_PATH='/icar-ug-ap-2025-historical-cutoffs';
export const ICAR_AP_PAGE_SIZE=24;
export const ICAR_AP_COURSES=['B.Sc. (Hons.) Agriculture','B.Sc. (Hons.) Horticulture','B.Sc. (Hons.) Community Science','B.Sc. (Hons.) Forestry','B.Sc. (Hons.) Sericulture','B.Sc. (Hons.) Food Nutrition and Dietetics','B.Sc. (Hons.) Nutural Farming','B.F.Sc. Bachelor of Fisheries Sciences','B.Tech. Agricultural Engineering','B.Tech. Bio-Technology','B.Tech. Dairy Technology','B.Tech. Food Technology'] as const;
export type IcarApCourse=typeof ICAR_AP_COURSES[number];
export const ICAR_AP_COUNTS:Record<IcarApCourse,number>={'B.Sc. (Hons.) Agriculture':28,'B.Sc. (Hons.) Horticulture':6,'B.Sc. (Hons.) Community Science':6,'B.Sc. (Hons.) Forestry':1,'B.Sc. (Hons.) Sericulture':1,'B.Sc. (Hons.) Food Nutrition and Dietetics':4,'B.Sc. (Hons.) Nutural Farming':1,'B.F.Sc. Bachelor of Fisheries Sciences':2,'B.Tech. Agricultural Engineering':8,'B.Tech. Bio-Technology':4,'B.Tech. Dairy Technology':2,'B.Tech. Food Technology':7};
export type IcarApRow=readonly [page:number,tableRow:number,round:string,domicile:string,course:IcarApCourse,university:string,category:string,marksStart:string,marksEnd:string,rankStart:string,rankEnd:string];
export type IcarApScope={course:IcarApCourse|'all',page:number};
export function parseIcarApScope(q:Record<string,string|string[]|undefined>):IcarApScope|null{
 if(Object.keys(q).length===0)return {course:'all',page:1};
 if(Object.keys(q).length!==2||typeof q.course!=='string'||typeof q.page!=='string'||(q.course!=='all'&&!ICAR_AP_COURSES.includes(q.course as IcarApCourse))||! /^[1-3]$/.test(q.page))return null;
 const course=q.course as IcarApScope['course'],page=Number(q.page),count=course==='all'?70:ICAR_AP_COUNTS[course];
 return page<=Math.ceil(count/ICAR_AP_PAGE_SIZE)?{course,page}:null;
}
export function icarApHref(s:IcarApScope){return ICAR_AP_PATH+'?course='+encodeURIComponent(s.course)+'&page='+s.page;}
