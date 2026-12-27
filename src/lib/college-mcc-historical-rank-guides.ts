import 'server-only';
import crosswalk from '../../data/verified/college-mcc-ug-historical-guide-crosswalk.json';
import {matchesReviewedInstitutionIdentity} from './reviewed-institution-identity';
import {MCC_UG_SOURCE_INDEX,MCC_UG_SOURCE_SHA256,parseMccUgFilters,queryMccUgRows,mccUgHref} from './mcc-neetug-round1-ranks';

type CollegeIdentity=Parameters<typeof matchesReviewedInstitutionIdentity>[0]&{_id:unknown;slug:string;status?:string;isDeleted?:boolean};
export type CollegeMccRankGuide={
    title:string;year:number;round:number;institutionLabel:string;programme:string;issuerInstituteCode:string;sourceUrl:string;
    scopes:{quota:string;href:string;matrixSource:string;groups:number}[];
};

/** Pinned exact college identity and exact issuer label only. No fallback from
 * an alias, umbrella institution, programme title or similar campus name. */
export function getCollegeMccHistoricalRankGuide(college:CollegeIdentity):CollegeMccRankGuide|null{
    if(crosswalk.schemaVersion!==1||crosswalk.year!==2026||crosswalk.round!==1||
        crosswalk.source!==MCC_UG_SOURCE_INDEX||crosswalk.sourceSha256!==MCC_UG_SOURCE_SHA256||
        !college._id||college.status!=='published'||college.isDeleted!==false||!college.slug)return null;
    const matches=crosswalk.rows.filter(row=>college.slug===row.slug&&matchesReviewedInstitutionIdentity(college,row,row.exactSourceMarker));
    if(matches.length!==1)return null;
    const row=matches[0];
    if(row.scopes.length===0||new Set(row.scopes.map(scope=>scope.quota)).size!==row.scopes.length)return null;
    const scopes=[];
    for(const scope of row.scopes){
        const filters=parseMccUgFilters({institution:row.institutionLabel,programme:row.programme,quota:scope.quota});
        if(filters.invalid||filters.institution!==row.institutionLabel||filters.programme!==row.programme||filters.quota!==scope.quota)return null;
        const result=queryMccUgRows(filters);
        if(result.total===0||result.rows.some(record=>record.institution!==row.institutionLabel||record.programme!==row.programme||record.quota!==scope.quota))return null;
        scopes.push({quota:scope.quota,href:mccUgHref(filters,1),matrixSource:scope.matrixSource,groups:result.total});
    }
    return {title:'MCC NEET UG historical ranks',year:crosswalk.year,round:crosswalk.round,institutionLabel:row.institutionLabel,
        programme:row.programme,issuerInstituteCode:row.issuerInstituteCode,sourceUrl:crosswalk.source,scopes};
}
