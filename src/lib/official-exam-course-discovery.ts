import 'server-only';
import {
    getOfficialExamCatalogueRecords,parseOfficialExamFilters,officialExamPageHref,searchOfficialExamCatalogue,
    type OfficialExamRecord,type OfficialExamFilters,OFFICIAL_EXAM_ROUTE,
} from './official-exam-catalogue';

export type OfficialExamCourseContext=Pick<OfficialExamRecord['courseLinks'][number],'slug'|'name'|'level'>;
export type OfficialExamCourseOption=OfficialExamCourseContext&{count:number};
const exactContext=(a:OfficialExamCourseContext,b:Pick<OfficialExamCourseContext,'slug'|'name'> & {level:string})=>a.slug===b.slug&&a.name===b.name&&a.level===b.level;

/** A source context slug is usable only when every reviewed candidate sharing it
 * agrees on the exact course name and level. Counts are distinct exam identities.
 * These are source navigation contexts, not canonical course/exam relationships. */
export function officialExamCourseOptions(records:readonly OfficialExamRecord[]):OfficialExamCourseOption[]{
    const bySlug=new Map<string,{context:OfficialExamCourseContext;exams:Set<string>;ambiguous:boolean}>();
    for(const record of records)for(const course of record.courseLinks){
        const existing=bySlug.get(course.slug);
        if(existing){
            if(!exactContext(existing.context,course))existing.ambiguous=true;
            existing.exams.add(record.slug);
        }else{
            bySlug.set(course.slug,{context:{slug:course.slug,name:course.name,level:course.level},exams:new Set([record.slug]),ambiguous:false});
        }
    }
    return [...bySlug.values()].filter(entry=>!entry.ambiguous).map(entry=>({...entry.context,count:entry.exams.size}))
        .sort((a,b)=>a.name.localeCompare(b.name,'en-IN')||a.slug.localeCompare(b.slug,'en-IN'));
}
export const OFFICIAL_EXAM_COURSE_OPTIONS=Object.freeze(officialExamCourseOptions(getOfficialExamCatalogueRecords()).map(option=>Object.freeze(option)));
const byCourseSlug=new Map(OFFICIAL_EXAM_COURSE_OPTIONS.map(option=>[option.slug,option]));
export function getOfficialExamCourseOption(raw:unknown):OfficialExamCourseOption|undefined{
    return typeof raw==='string'&&raw.length<=120&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(raw)?byCourseSlug.get(raw):undefined;
}
export function exactOfficialExamCourseContext(course:{slug:string;name:string;level:string}):OfficialExamCourseOption|undefined{
    const option=getOfficialExamCourseOption(course.slug);
    return option&&exactContext(option,course)?option:undefined;
}

export type OfficialExamCatalogueFilters=OfficialExamFilters&{course:string};
type Params=Parameters<typeof parseOfficialExamFilters>[0];
export function parseOfficialExamCatalogueFilters(params:Params):OfficialExamCatalogueFilters{
    return {...parseOfficialExamFilters(params),course:getOfficialExamCourseOption(params.course)?.slug??''};
}
export function officialExamCataloguePageHref(input:OfficialExamCatalogueFilters,page:number):string{
    const core=officialExamPageHref(input,page);
    const course=getOfficialExamCourseOption(input.course);
    if(!course)return core;
    const queryAt=core.indexOf('?');
    const params=new URLSearchParams(queryAt===-1?'':core.slice(queryAt+1));
    params.set('course',course.slug);
    return OFFICIAL_EXAM_ROUTE+'?'+params.toString();
}
/** Preserve all existing core query/category/year/sorting/pagination behavior,
 * filtering the validated source identities first by exact source context. */
export function searchOfficialExamCourseCatalogue(filters:OfficialExamCatalogueFilters){
    const course=getOfficialExamCourseOption(filters.course);
    const records=getOfficialExamCatalogueRecords();
    return searchOfficialExamCatalogue(filters,course?records.filter(record=>record.courseLinks.some(candidate=>exactContext(candidate,course))):records);
}
export function officialExamCourseContextHref(course:{slug:string;name:string;level:string}):string|undefined{
    const exact=exactOfficialExamCourseContext(course);
    return exact?officialExamCataloguePageHref({q:'',level:'',category:'',year:'',page:1,course:exact.slug},1):undefined;
}
