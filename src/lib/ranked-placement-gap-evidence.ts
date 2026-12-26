import 'server-only';
import data from '../../data/verified/ranked-placement-gap-evidence-7.json';
import {hasPublishedPlacementData} from './nirf-placement-evidence';

export type RankedPlacementGapEvidence=typeof data.rows[number];
type CollegeIdentity=Parameters<typeof import('./nirf-placement-evidence').getNirfPlacementFallback>[0];
const host=(url:URL)=>url.hostname.replace(/^www\./,'');
function sameWebsite(a?:string|null,b?:string|null){
    if(!a||!b)return false;
    try{
        const x=new URL(a),y=new URL(b);
        return [x,y].every(u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash)
            &&host(x)===host(y)&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search;
    }catch{return false;}
}
const identityKey=(name:string,city:string,state:string)=>JSON.stringify([name,city,state]);
const byIdentity=new Map<string,RankedPlacementGapEvidence[]>();
function validRow(row:RankedPlacementGapEvidence){
    try{
        const u=new URL(row.sourceUrl);
        const domain=host(new URL(row.officialWebsite));
        const expectedYear=row.submissionEdition===2024?'2022-23':'2023-24';
        const sourceAllowed=row.submissionEdition===2024
            ?host(u)==='nirfindia.org'&&u.pathname.startsWith('/nirfpdfcdn/2024/pdf/')&&u.pathname.endsWith('/'+row.sourceId+'.pdf')
            :row.submissionEdition===2025&&host(u)===domain;
        return sourceAllowed&&u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search
            &&/\.pdf$/i.test(u.pathname)&&/^#page=[1-9]\d{0,3}$/.test(u.hash)
            &&row.cohorts.length>0&&row.cohorts.every(c=>{
                const nums=[c.graduatingInMinimumTime,c.placed,c.selectedForHigherStudies];
                return c.graduationAcademicYear===expectedYear&&nums.every(n=>Number.isSafeInteger(n)&&n>=0)
                    &&c.graduatingInMinimumTime>0&&c.placed+c.selectedForHigherStudies<=c.graduatingInMinimumTime
                    &&(c.medianStatus==='withheld-source-discrepancy'?c.medianSourceAmountInr===null:
                        c.medianStatus===(row.submissionEdition===2024?'reported-annual':'reported-period-not-stated')
                        &&c.medianSourceAmountInr!==null&&Number.isSafeInteger(c.medianSourceAmountInr)&&c.medianSourceAmountInr>0&&c.placed>0);
            });
    }catch{return false;}
}
for(const row of data.rows){
    if(!validRow(row))continue;
    const key=identityKey(row.institutionName,row.city,row.state),existing=byIdentity.get(key)??[];
    existing.push(row);byIdentity.set(key,existing);
}
/** Historical disclosures, separate from published admin placement metrics and existing primary fallback. */
export function getRankedPlacementGapEvidence(college:CollegeIdentity):RankedPlacementGapEvidence|null{
    const {name,cityName,stateName,dataSourceNote}=college;
    if(hasPublishedPlacementData(college.placement)||college.status!=='published'||college.isDeleted!==false
        ||!cityName||!stateName||typeof dataSourceNote!=='string'
        ||/demonstration data|demo data|development sample|illustrative samples?|synthetic data/i.test(dataSourceNote))return null;
    const matches=(byIdentity.get(identityKey(name,cityName,stateName))??[]).filter(row=>{
        if(college.ownership!==row.ownership||!sameWebsite(college.contact?.website,row.officialWebsite))return false;
        return [': ', ', '].some(delimiter=>{
            const marker='('+row.sourceId+')'+delimiter+row.rankingSource;
            const pos=dataSourceNote.indexOf(marker);
            return pos>=0&&/^(?:$|\s|[.;](?:\s|$))/.test(dataSourceNote.slice(pos+marker.length));
        });
    });
    return matches.length===1?matches[0]:null;
}
export const rankedPlacementGapReviewedOn=data.reviewedOn;
