import 'server-only';
import data from '../../data/verified/nonranked-placement-evidence-2.json';
import {hasPublishedPlacementData} from './nirf-placement-evidence';

export type NonrankedPlacementEvidence=typeof data.rows[number];
type CollegeIdentity=Parameters<typeof import('./nirf-placement-evidence').getNirfPlacementFallback>[0];
const host=(u:URL)=>u.hostname.replace(/^www\./,'');
function safeUrl(raw:string){try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null;}catch{return null;}}
function sameWebsite(a?:string|null,b?:string|null){
    if(!a||!b)return false;
    const x=safeUrl(a),y=safeUrl(b);
    return Boolean(x&&y&&!x.hash&&!y.hash&&host(x)===host(y)&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search);
}
function validRow(row:NonrankedPlacementEvidence){
    const u=safeUrl(row.sourceUrl),site=safeUrl(row.officialWebsite);
    if(!u||!site||u.search||!/^#page=[1-9]\d{0,3}$/.test(u.hash)||!u.pathname.toLowerCase().endsWith('.pdf')
        ||!(host(u)===host(site)||host(u).endsWith('.'+host(site)))
        ||!/^IR-[EO]-U-\d{4}$/.test(row.submissionInstituteId)
        ||row.submissionInstituteId[3]!== (row.sourceCategory==='Engineering'?'E':'O')
        ||![2024,2025,2026].includes(row.submissionEdition)||!row.cohorts.length)return false;
    const expectedYear=`${row.submissionEdition-2}-${String(row.submissionEdition-1).slice(-2)}`, groups=new Set<string>();
    for(const c of row.cohorts){
        if(!/^(UG[345]|PG[123]|PGIntegrated5)$/.test(c.programmeGroup)||groups.has(c.programmeGroup)
            ||c.graduationAcademicYear!==expectedYear||![c.graduatingInMinimumTime,c.placed,c.selectedForHigherStudies].every(n=>Number.isSafeInteger(n)&&n>=0)
            ||c.graduatingInMinimumTime<=0||c.placed+c.selectedForHigherStudies>c.graduatingInMinimumTime)return false;
        if(c.placed===0){if(c.medianStatus!=='not-applicable-zero-placed'||c.medianSourceAmountInr!==null)return false;}
        else if(c.medianStatus==='withheld-scope-not-stated'){if(c.medianSourceAmountInr!==null)return false;}
        else if(c.medianStatus!=='reported-period-not-stated'||c.medianSourceAmountInr===null||!Number.isSafeInteger(c.medianSourceAmountInr)||c.medianSourceAmountInr<=0)return false;
        groups.add(c.programmeGroup);
    }
    return true;
}
const rows=data.rows.filter(validRow);
export function getNonrankedPlacementEvidence(college:CollegeIdentity):NonrankedPlacementEvidence|null{
    if(college.status!=='published'||college.isDeleted!==false||hasPublishedPlacementData(college.placement))return null;
    const matches=rows.filter(row=>college.name===row.institutionName&&college.cityName===row.city&&college.stateName===row.state
        &&college.ownership===row.ownership&&sameWebsite(college.contact?.website,row.officialWebsite)
        &&college.dataSourceNote===row.sourceNote);
    return matches.length===1?matches[0]:null;
}
export const nonrankedPlacementReviewedOn=data.reviewedOn;
