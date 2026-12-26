import 'server-only';
import data from '../../data/verified/nonranked-campus-library-gap-5.json';
import {hasAdminFacilities} from './campus-facility-evidence';

type CollegeIdentity=Parameters<typeof import('./campus-facility-evidence').getCampusFacilityFallback>[0];
export type NonrankedCampusLibraryGap=typeof data.institutions[number];
const host=(u:URL)=>u.hostname.replace(/^www\./,'');
function safeUrl(raw:string){
    try{
        const u=new URL(raw);
        return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null;
    }catch{return null;}
}
function exactWebsite(a?:string|null,b?:string|null){
    const x=a?safeUrl(a):null,y=b?safeUrl(b):null;
    return Boolean(x&&y&&!x.hash&&!y.hash&&host(x)===host(y)&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search);
}
const deogharSource='https://www.aiimsdeoghar.edu.in/departments/details/53?q=Central+Library&root=departments';
function sourceAllowed(raw:string,base:string){
    const u=safeUrl(raw),v=safeUrl(base);
    if(!u||!v||!(host(u)===host(v)||host(u).endsWith('.'+host(v))))return false;
    return (!u.search||raw===deogharSource)
        &&(!u.hash||(/\.pdf$/i.test(u.pathname)&&/^#page=[1-9]\d{0,3}$/.test(u.hash)));
}
const identityKey=(name:string,city:string,state:string)=>JSON.stringify([name,city,state]);
const byIdentity=new Map<string,NonrankedCampusLibraryGap[]>();
for(const row of data.institutions){
    if(!['Government','Private','Deemed'].includes(row.ownership)||row.items.length!==1
        ||!row.items.every(i=>i.kind==='library'&&i.reviewedOn===data.reviewedOn&&i.title.trim()&&i.detail.trim()&&sourceAllowed(i.sourceUrl,row.officialWebsite)))continue;
    const key=identityKey(row.institutionName,row.city,row.state),existing=byIdentity.get(key)??[];
    existing.push(row);byIdentity.set(key,existing);
}
/** Reviewed source references only. Admin's facility data takes precedence. */
export function getNonrankedCampusLibraryGap(college:CollegeIdentity):NonrankedCampusLibraryGap|null{
    const {name,cityName,stateName,dataSourceNote}=college;
    if(hasAdminFacilities(college)||college.status!=='published'||college.isDeleted!==false
        ||!cityName||!stateName||typeof dataSourceNote!=='string'
        ||/demonstration data|demo data|development sample|illustrative samples?|synthetic data/i.test(dataSourceNote))return null;
    const matches=(byIdentity.get(identityKey(name,cityName,stateName))??[]).filter(row=>
        college.ownership===row.ownership&&exactWebsite(college.contact?.website,row.officialWebsite)
        &&dataSourceNote==='Official institution identity ('+row.sourceId+'): '+row.governmentSource+'. Campus: '+row.locationSource+'. Rank and other metrics not verified.');
    return matches.length===1?matches[0]:null;
}
