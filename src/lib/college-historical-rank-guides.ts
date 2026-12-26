import 'server-only';
import raw from '../../data/verified/college-josaa-historical-guide-crosswalk.json';
import { matchesReviewedInstitutionIdentity } from './reviewed-institution-identity';

type CollegeIdentity = Parameters<typeof matchesReviewedInstitutionIdentity>[0] & {_id:unknown;status?:string;isDeleted?:boolean};
const guideRoutes = {
    IIT: {href:'/josaa-cutoffs',title:'JoSAA IIT historical ranks',sourceScope:'IIT'},
    NIT: {href:'/josaa-nit-historical-ranks',title:'JoSAA NIT historical ranks',sourceScope:'NIT'},
    GFTI: {href:'/josaa-iiit-gfti-historical-ranks',title:'JoSAA IIIT/GFTI historical ranks',sourceScope:'GFTI'},
} as const;

export function getCollegeHistoricalRankGuide(college:CollegeIdentity){
    if (raw.schemaVersion!==1 || raw.year!==2026 || raw.round!==5 || raw.source!=='https://josaa.nic.in/or-cr/') return null;
    if (!college._id || college.status!=='published' || college.isDeleted!==false) return null;
    const rows=raw.rows.filter(row=>matchesReviewedInstitutionIdentity(college,{...row,website:row.officialWebsite},row.exactSourceMarker));
    if(rows.length!==1) return null;
    const row=rows[0];
    if(!Object.hasOwn(guideRoutes,row.scope)) return null;
    return {...guideRoutes[row.scope as keyof typeof guideRoutes],filterLabel:row.filterLabel,year:raw.year,round:raw.round,sourceUrl:raw.source};
}
