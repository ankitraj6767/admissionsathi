import manifest from '../../data/verified/course-degree-families-1.json';

export type CourseFamilyIdentity = {slug?:string;name?:string;level?:string;categoryName?:string};
type CourseDescriptor = typeof manifest.families[number]['root'];
export type DegreeFamily = typeof manifest.families[number];

/** This is an explicitly reviewed qualification-family mapping. Never infer
 * membership from a prefix, stream, words in a title, or degree equivalence.
 * In particular B.E., dual/integrated, PGDM, MS Pharm and LLB are distinct. */
export const DEGREE_FAMILIES: readonly DegreeFamily[] = manifest.families;

function exactIdentity(actual:CourseFamilyIdentity,reviewed:CourseDescriptor) {
    return actual.slug===reviewed.slug && actual.name===reviewed.name
        && actual.level===reviewed.level && actual.categoryName===reviewed.categoryName;
}

export function degreeFamilyRoot(course:CourseFamilyIdentity):DegreeFamily|undefined {
    return DEGREE_FAMILIES.find(family=>exactIdentity(course,family.root));
}

export function degreeFamilyMember(course:CourseFamilyIdentity, family:DegreeFamily):CourseDescriptor|undefined {
    return family.members.find(member=>exactIdentity(course,member));
}

export function isRootDegreeFamilySlug(slug:string):boolean {
    return DEGREE_FAMILIES.some(f=>f.root.slug===slug);
}

export const degreeFamilyReviewDate=manifest.reviewedOn;
