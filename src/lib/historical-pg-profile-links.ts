import 'server-only';
import {matchesReviewedInstitutionIdentity,rankedSourceMarker} from './reviewed-institution-identity';
import first from '../../data/verified/nirf-2025-cohort.json';
import fifth from '../../data/verified/nirf-2025-cohort-5.json';
import neutral from '../../data/verified/official-institution-identities-1.json';

type College = {
    _id:unknown; slug:string; name:string; cityName?:string|null; stateName?:string|null; ownership?:string|null;
    status?:string; isDeleted?:boolean; contact?:{website?:string|null}|null; dataSourceNote?:string|null;
};
/** Reviewed public slugs independently checked against the 240-profile sitemap and
 * live profile headings. Only these catalogue routes are allowed, never a fuzzy
 * name/path generated from a student's query or a user-controlled record. */
const entries=[
    {sourceId:'IR-O-U-0500',slug:'banaras-hindu-university-varanasi',href:'/official-bhu-pg-programmes'},
    {sourceId:'IR-O-U-0120',slug:'university-of-delhi-delhi',href:'/official-du-pg-programmes'},
    {sourceId:'IR-O-U-0108',slug:'jamia-millia-islamia-new-delhi',href:'/official-jmi-pg-programmes'},
    {sourceId:'IR-O-U-0109',slug:'jawaharlal-nehru-university-new-delhi',href:'/official-jnu-pg-programmes'},
    {sourceId:'IR-O-U-0392',slug:'central-university-of-rajasthan-kishangarh',href:'/official-curaj-pg-programmes'},
    {sourceId:'IR-O-U-0195',slug:'university-of-jammu-jammu',href:'/official-jammu-pg-programmes'},
    {sourceId:'issuer-sikkim-university',slug:'sikkim-university-gangtok',href:'/official-sikkim-pg-programmes'},
] as const;
const known=[...first.institutions,...fifth.institutions,...neutral.institutions];
/** Historical catalogue pointers coexist with any relation status, because
 * they are not a fallback relation list and never assert current offerings. */
export function matchHistoricalPgProfileLink(college:College):{href:string;institution:string}|null{
    if(typeof college._id!=='string'||! /^[a-f0-9]{24}$/i.test(college._id)||college.status!=='published'||college.isDeleted!==false||typeof college.slug!=='string')return null;
    const entry=entries.find(e=>e.slug===college.slug);
    if(!entry)return null;
    const candidates=known.filter(row=>row.sourceId===entry.sourceId);
    if(candidates.length!==1)return null;
    const source=candidates[0]!;
    const marker='rankingSource' in source ? rankedSourceMarker(source.sourceId,source.rankingSource) :
        'Official institution identity ('+source.sourceId+'): '+source.governmentSource+'. Campus: '+source.locationSource+'.';
    if(!matchesReviewedInstitutionIdentity(college,source,marker))return null;
    return {href:entry.href,institution:source.name};
}
