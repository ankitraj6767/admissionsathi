import 'server-only';
import { createHash } from 'node:crypto';
import raw from '../../data/verified/ncahp-course-advisory-2026-review.json';
import gazette from '../../data/verified/ugc-ncahp-degree-nomenclature-2026-amendment5.json';
const pinned='3a365d1ed9ab9d9781df7047118a5bad8e480b8018ad339d3489a8cf6e7d41f1';
type Manifest=typeof raw;
export function validateNcahpCourseAdvisory(input:unknown):Manifest {
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==pinned)throw new Error('Reviewed NCAHP course advisory identity snapshot differs');
    return structuredClone(raw);
}
const reviewed=validateNcahpCourseAdvisory(raw);
type CourseIdentity={slug?:unknown;name?:unknown;level?:unknown;categoryName?:unknown;status?:unknown;isDeleted?:unknown;durationMonths?:unknown};
/** Exact canonical identity and valid recorded scalar duration only, not a fuzzy alias or live programme check. */
export function matchNcahpCourseAdvisory(course:CourseIdentity){
    if(course.status!=='published'||course.isDeleted!==false||gazette.source.sourcePdfSha256!==reviewed.source.fifth2026.sha256)return null;
    const entry=reviewed.entries.find(e=>course.slug===e.canonical.slug&&course.name===e.canonical.name&&course.level===e.canonical.level&&course.categoryName===e.canonical.categoryName);
    if(!entry)return null;
    const row=gazette.records.find(r=>r.serial===entry.gazetteSerial);
    if(!row)return null;
    const source=reviewed.source;
    if(entry.kind==='generic-specialization-rule'){
        if(entry.base.expanded!=='Master of Physiotherapy'||!gazette.specializationRule.physiotherapySerials.includes(row.serial)||!row.expanded.startsWith('Master of Physiotherapy in '))return null;
        return {kind:'generic-specialization-rule' as const,entry,source,specializationRule:gazette.specializationRule};
    }
    const months=course.durationMonths;
    if(row.expanded!==entry.base.expanded||row.level!==entry.base.level||typeof months!=='number'||!Number.isInteger(months)||months<1||months>120||months>=row.minimumDurationYears*12)return null;
    return {kind:'duration-minimum' as const,entry,source,row,recordedDurationMonths:months};
}
