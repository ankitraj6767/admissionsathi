import type { CounsellorDoc } from '@/db/models/counselling.model';
import { bookingDuration } from '@/lib/counselling/student-booking-time';

export type PublicCounsellorDirectoryFields = Pick<CounsellorDoc,'name'|'slug'|'designation'|'bio'|'languages'|'specializations'|'experienceYears'|'rating'|'sessionModes'|'freeSessionMinutes'|'isAcceptingLeads'|'isFeatured'|'status'|'isDeleted'>;
export type PublicCounsellorProfile = PublicCounsellorDirectoryFields & Pick<CounsellorDoc,'_id'|'availability'|'maxDailyBookings'|'qualifications'|'completedSessions'|'paidSessionMinutes'|'paidSessionFee'|'seo'>;
export type CounsellorRequestState = 'request-preferences' | 'not-accepting' | 'request-options-unknown';

export function recordedLabels(values: unknown): string[] {
    return Array.isArray(values) ? [...new Set(values.filter((value):value is string=>typeof value==='string'&&!!value.trim()).map(value=>value.trim()))] : [];
}

export function supportedCounsellorModes(profile: Pick<PublicCounsellorDirectoryFields,'sessionModes'>): string[] {
    return recordedLabels(profile.sessionModes).filter(mode=>mode==='Video Call'||mode==='Phone Call');
}

export function counsellorRequestState(profile: Pick<PublicCounsellorDirectoryFields,'isAcceptingLeads'|'status'|'isDeleted'|'sessionModes'|'freeSessionMinutes'>): CounsellorRequestState {
    if(profile.status!=='active'||profile.isDeleted===true||profile.isAcceptingLeads!==true)return 'not-accepting';
    if(!supportedCounsellorModes(profile).length||bookingDuration(profile.freeSessionMinutes)===null)return 'request-options-unknown';
    return 'request-preferences';
}

export function recordedCounsellorRating(rating: PublicCounsellorDirectoryFields['rating']|undefined): string {
    if(rating&&Number.isSafeInteger(rating.count)&&rating.count===0)return 'No recorded ratings';
    if(rating&&Number.isSafeInteger(rating.count)&&rating.count>0&&Number.isFinite(rating.average)&&rating.average>=1&&rating.average<=5)return `${rating.average.toFixed(1)} / 5 · ${rating.count.toLocaleString('en-IN')} recorded ratings`;
    return 'Rating not reported';
}
export function recordedCounsellorExperience(value: unknown): string {
    return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0 ? `${value.toLocaleString('en-IN')} years recorded`:'Experience not reported';
}

export interface CounsellorSummary {
    slug:string;name:string;designation:string;bio:string;languages:string[];specializations:string[];
    experience:string;rating:string;sessionMinutes:number|null;sessionModes:string[];
    requestState:CounsellorRequestState;featured:boolean;
}

/** Explicit client projection: no database ID, email, phone, consultation
 * templates, private user ids, availability rules, or CRM load fields. */
export function toCounsellorSummary(profile:PublicCounsellorDirectoryFields):CounsellorSummary {
    return {
        slug:profile.slug,name:profile.name,designation:profile.designation||'Designation not recorded',bio:profile.bio||'',
        languages:recordedLabels(profile.languages),specializations:recordedLabels(profile.specializations),
        experience:recordedCounsellorExperience(profile.experienceYears),rating:recordedCounsellorRating(profile.rating),
        sessionMinutes:typeof profile.freeSessionMinutes==='number'?bookingDuration(profile.freeSessionMinutes):null,
        sessionModes:supportedCounsellorModes(profile),requestState:counsellorRequestState(profile),featured:profile.isFeatured===true,
    };
}

/** Malformed/repeated preferred profiles must not silently become a general request. */
export function namedCounsellorParam(value: unknown): {requested:boolean;slug?:string} {
    if(value===undefined)return {requested:false};
    return typeof value==='string'&&/^[a-z0-9][a-z0-9-]{0,139}$/.test(value)?{requested:true,slug:value}:{requested:true};
}
