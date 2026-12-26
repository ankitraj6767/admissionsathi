import { getOfficialResourceReference, officialResourceMetadata, type OfficialResourceMetadata, type OfficialResourceEntry } from '@/lib/official-resource-reference';
import reviewed from '../../data/verified/official-exam-resource-catalogue.json';

type Row=Record<string,unknown>;
export const OFFICIAL_RESOURCE_LOCK_FIELDS=[
    'officialReference','slug','title','type','description','relatedExamName','externalUrl','year','relatedExam',
    'isFree','requiresLogin','contentHtml','fileUrl','fileSizeKb','fileType','videoUrl','price','thumbnail',
    'relatedCourse','relatedState','subject','durationMinutes','questionCount','difficulty','webinarAt','speakerName',
] as const;
const ABSENT_MATERIAL_FIELDS=[
    'contentHtml','fileUrl','fileSizeKb','fileType','videoUrl','price','thumbnail',
    'relatedCourse','relatedState','subject','durationMinutes','questionCount','difficulty','webinarAt','speakerName',
] as const;
export function hasOfficialResourceMarker(row:Row|null):boolean{
    return Boolean(row&&Object.hasOwn(row,'officialReference')&&row.officialReference!==undefined);
}
/** Display only exact pinned scalar source metadata, never arbitrary raw
 * nested marker values from a corrupt/legacy document. */
export function reviewedOfficialResourceMetadata(value:unknown):OfficialResourceMetadata|undefined{
    if(!value||typeof value!=='object'||Array.isArray(value))return undefined;
    const row=value as Row;
    const entry=reviewed.records.find(candidate=>candidate.sourceId===row.sourceId);
    if(!entry)return undefined;
    const expected=officialResourceMetadata(entry as OfficialResourceEntry);
    return Object.keys(row).length===Object.keys(expected).length
        &&Object.entries(expected).every(([key,val])=>row[key]===val)?expected:undefined;
}
const reserved=new Set(reviewed.records.map(row=>row.slug));
export function isReservedOfficialResourceSlug(value:unknown):boolean{return typeof value==='string'&&reserved.has(value);}
const validId=(value:unknown)=>typeof value==='string'?/^[a-f0-9]{24}$/i.test(value):
    Boolean(value&&typeof value==='object'&&'toHexString' in value&&typeof value.toHexString==='function'&&/^[a-f0-9]{24}$/i.test(String(value.toHexString())));
/** The exact reviewed identity may be preflighted on a private draft. This
 * does not make the row public; the public helper still requires published. */
export function exactOfficialResourceStoredRecord(row:Row):OfficialResourceEntry|null{
    if(!hasOfficialResourceMarker(row))return null;
    const matched=getOfficialResourceReference({...row,status:'published',isDeleted:false});
    if(!matched||ABSENT_MATERIAL_FIELDS.some(field=>row[field]!=null))return null;
    if(matched.yearFrom===matched.yearTo?row.year!==matched.yearTo:row.year!=null)return null;
    if(row.relatedExam!=null&&!validId(row.relatedExam))return null;
    // Only a single-cycle reference is eligible for the optional stored exam
    // relation established by the reviewed preview. Never infer a modern
    // association for a multi-year issuer resource.
    if(matched.yearFrom!==matched.yearTo&&row.relatedExam!=null)return null;
    return matched;
}
