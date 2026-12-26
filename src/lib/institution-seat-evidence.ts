import 'server-only';
import { matchesReviewedInstitutionIdentity, rankedSourceMarker, reviewedInstitutionNames } from './reviewed-institution-identity';
import data from '../../data/verified/institution-seat-evidence-1.json';

export type InstitutionSeatEvidence = typeof data.institutions[number];
export type NmcIntakeEvidence = InstitutionSeatEvidence['nmcIntake'][number];
export type MccQuotaEvidence = InstitutionSeatEvidence['mccRound1Quotas'][number];
export const institutionSeatEvidenceSources=Object.freeze(data.sources);
export const institutionSeatEvidenceReviewedOn=data.reviewedOn;

type CollegeIdentity = {
    name:string;
    cityName?:string|null;
    stateName?:string|null;
    ownership?:string|null;
    status?:string;
    isDeleted?:boolean;
    contact?:{website?:string|null}|null;
    dataSourceNote?:string|null;
};
const key=(name:string,city:string,state:string)=>JSON.stringify([name,city,state]);
const byIdentity=new Map<string,InstitutionSeatEvidence[]>();
for(const row of data.institutions){
    const i=row.identity;
    const names=i.sourceId==='IR-D-C-45654'&&i.sourceKind==='ranked'
        ?reviewedInstitutionNames({sourceId:i.sourceId,name:i.name,city:i.city,state:i.state,website:i.officialWebsite,ownership:'Private'})
        :[i.name];
    for(const name of names){
        const k=key(name,i.city,i.state),list=byIdentity.get(k)??[];
        list.push(row);byIdentity.set(k,list);
    }
}
function sameWebsite(a?:string|null,b?:string|null):boolean{
    if(!a||!b)return false;
    try{
        const x=new URL(a),y=new URL(b);
        return [x,y].every(u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash)
            &&x.hostname.replace(/^www\./,'')===y.hostname.replace(/^www\./,'')
            &&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')
            &&x.search===y.search;
    }catch{return false;}
}

/** Exact pre-reviewed institution/campus fingerprints only. Source records
 * do not set live seat counts, admissions, programme relationships or predictors. */
export function getInstitutionSeatEvidence(college:CollegeIdentity):InstitutionSeatEvidence|null{
    const {name,cityName,stateName,dataSourceNote}=college;
    if(college.status!=='published'||college.isDeleted!==false||!cityName||!stateName||typeof dataSourceNote!=='string'
        ||/demonstration data|demo data|illustrative samples?|synthetic data/i.test(dataSourceNote))return null;
    const candidates=byIdentity.get(key(name,cityName,stateName))??[];
    const matches=candidates.filter(row=>{
        const i=row.identity;
        if(i.sourceId==='IR-D-C-45654'&&i.sourceKind==='ranked'&&name!==i.name){
            return matchesReviewedInstitutionIdentity(college,{sourceId:i.sourceId,name:i.name,city:i.city,state:i.state,website:i.officialWebsite,ownership:'Private'},rankedSourceMarker(i.sourceId,i.identitySourceUrl));
        }
        if(!sameWebsite(college.contact?.website,i.officialWebsite))return false;
        if(i.sourceKind==='issuer')return dataSourceNote==='Official institution identity ('+i.sourceId+'): '+i.identitySourceUrl+'. Campus: '+i.locationSourceUrl+'. Rank and other metrics not verified.';
        if(i.sourceKind!=='ranked')return false;
        return [': ', ', '].some(delimiter=>{
            const marker='('+i.sourceId+')'+delimiter+i.identitySourceUrl;
            const pos=dataSourceNote.indexOf(marker);
            return pos>=0&&/^(?:$|\s|[.;](?:\s|$))/.test(dataSourceNote.slice(pos+marker.length));
        });
    });
    return matches.length===1?matches[0]:null;
}

export function nmcIntakeSourceUrl(row:NmcIntakeEvidence):string{
    const source=row.sourceKey==='nmc2026'?data.sources.nmc2026:data.sources.nmc2025;
    return source.sourceUrl+'#page='+row.sourcePage;
}
export function mccQuotaSourcePages(group:MccQuotaEvidence){
    return [...new Set(group.rows.map(r=>r.sourcePage))].sort((a,b)=>a-b).map(page=>({page,href:data.sources.mcc2026.sourceUrl+'#page='+page}));
}
