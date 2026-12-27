import 'server-only';
import crosswalk from '../../data/verified/college-mcc-pg-historical-guide-crosswalk.json';
import {matchesReviewedInstitutionIdentity} from './reviewed-institution-identity';

type CollegeIdentity=Parameters<typeof matchesReviewedInstitutionIdentity>[0]&{_id:unknown;slug:string;status?:string;isDeleted?:boolean};
export type CollegeMccPgRankGuide={
    year:number;programme:string;quota:string;issuerInstituteCode:string;matrixSource:string;
    rounds:{round:1|2;institutionLabel:string;sourceUrl:string;href:string;groups:number}[];
};

/** Only explicitly reviewed exact identities and literal, independently
 * verified round-specific source labels; neither user ranks nor categories
 * are included in links. The source matrices do not establish current seats. */
export async function getCollegeMccPgHistoricalRankGuide(college:CollegeIdentity):Promise<CollegeMccPgRankGuide|null>{
    if(crosswalk.schemaVersion!==1||crosswalk.year!==2026||
        !college._id||college.status!=='published'||college.isDeleted!==false||!college.slug)return null;
    const matches=crosswalk.rows.filter(row=>college.slug===row.slug&&
        matchesReviewedInstitutionIdentity(college,row,row.exactSourceMarker)&&
        (row.sourceKind!=='issuer'||college.dataSourceNote===row.exactSourceMarker));
    if(matches.length!==1)return null;
    const row=matches[0];
    if(!/^\d{6}$/.test(row.issuerInstituteCode)||!row.matrixSource.startsWith(crosswalk.matrixPdf+'#page=')||
        !/^\d+$/.test(row.matrixSource.split('#page=')[1])||row.quota!=='All India')return null;
    // Do not decode either large PG source manifest for unmatched college profiles.
    const [{MCC_PG_SOURCE_INDEX,MCC_PG_SOURCE_SHA256,parseMccPgFilters,queryMccPgRows,mccPgHref},
        {MCC_PG_R2_INDEX,MCC_PG_R2_SOURCE_SHA256,parseMccPgR2Filters,queryMccPgR2Rows,mccPgR2Href}]=await Promise.all([
        import('./mcc-neetpg-round1-ranks'),import('./mcc-neetpg-round2-ranks'),
    ]);
    if(crosswalk.round1.sourceIndex!==MCC_PG_SOURCE_INDEX||crosswalk.round1.sourceSha256!==MCC_PG_SOURCE_SHA256||
        crosswalk.round2.sourceIndex!==MCC_PG_R2_INDEX||crosswalk.round2.sourceSha256!==MCC_PG_R2_SOURCE_SHA256)return null;
    const filters1=parseMccPgFilters({institution:row.round1InstitutionLabel,programme:row.programme,quota:row.quota});
    const filters2=parseMccPgR2Filters({institution:row.round2InstitutionLabel,programme:row.programme,quota:row.quota});
    if(filters1.invalid||filters2.invalid||filters1.institution!==row.round1InstitutionLabel||filters2.institution!==row.round2InstitutionLabel||
        filters1.programme!==row.programme||filters2.programme!==row.programme||filters1.quota!==row.quota||filters2.quota!==row.quota)return null;
    const result1=queryMccPgRows(filters1),result2=queryMccPgR2Rows(filters2);
    const exact=(result:typeof result1|typeof result2,label:string)=>result.total>0&&result.rows.length===result.total&&
        result.rows.every(record=>record.institution===label&&record.programme===row.programme&&record.quota===row.quota);
    if(!exact(result1,row.round1InstitutionLabel)||!exact(result2,row.round2InstitutionLabel))return null;
    return {year:crosswalk.year,programme:row.programme,quota:row.quota,issuerInstituteCode:row.issuerInstituteCode,matrixSource:row.matrixSource,
        rounds:[
            {round:1,institutionLabel:row.round1InstitutionLabel,sourceUrl:crosswalk.round1.sourceIndex,href:mccPgHref(filters1,1),groups:result1.total},
            {round:2,institutionLabel:row.round2InstitutionLabel,sourceUrl:crosswalk.round2.sourceIndex,href:mccPgR2Href(filters2,1),groups:result2.total},
        ]};
}
