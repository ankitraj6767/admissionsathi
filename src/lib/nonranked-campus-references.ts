import 'server-only';
import facilities from '../../data/verified/nonranked-campus-facilities-gap-6.json';
import media from '../../data/verified/nonranked-campus-media-1.json';
import {hasAdminFacilities} from './campus-facility-evidence';

type Profile=Parameters<typeof import('./campus-facility-evidence').getCampusFacilityFallback>[0];
type Identity={sourceId:string;institutionName:string;city:string;state:string;ownership:string;officialWebsite:string;governmentSource:string;locationSource:string};
export type NonrankedCampusFacilityGap6=typeof facilities.institutions[number];
export type NonrankedCampusMediaReference=typeof media.rows[number];
const host=(u:URL)=>u.hostname.replace(/^www\./,'');
const key=(name:string,city:string,state:string)=>JSON.stringify([name,city,state]);
function https(raw:string){
    try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null;}catch{return null;}
}
function website(a?:string|null,b?:string|null){
    const x=a?https(a):null,y=b?https(b):null;
    return Boolean(x&&y&&!x.hash&&!y.hash&&host(x)===host(y)&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search);
}
const externalFacilitySource:Readonly<Record<string,string>>={
    'issuer-aiims-rajkot':'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2044135&lang=2&reg=3',
    'issuer-private-assam-kaziranga-university':'https://kzu.ac.in/library',
};
function allowed(row:Identity,raw:string,facility=false){
    const u=https(raw),base=https(row.officialWebsite);
    if(!u||!base)return false;
    if(facility&&externalFacilitySource[row.sourceId]===raw)return true;
    return (host(u)===host(base)||host(u).endsWith('.'+host(base)))&&!u.search
        &&(!u.hash||(/\.pdf$/i.test(u.pathname)&&/^#page=[1-9]\d{0,3}$/.test(u.hash)));
}
function findMatches<T extends Identity>(profile:Profile,byIdentity:Map<string,T[]>):T[]{
    const {name,cityName,stateName,dataSourceNote}=profile;
    if(profile.status!=='published'||profile.isDeleted!==false||!cityName||!stateName||typeof dataSourceNote!=='string'
        ||/demonstration data|demo data|development sample|illustrative samples?|synthetic data/i.test(dataSourceNote))return [];
    const matches=(byIdentity.get(key(name,cityName,stateName))??[]).filter(row=>
        profile.ownership===row.ownership&&website(profile.contact?.website,row.officialWebsite)
        &&dataSourceNote==='Official institution identity ('+row.sourceId+'): '+row.governmentSource+'. Campus: '+row.locationSource+'. Rank and other metrics not verified.');
    return matches.length===1?matches:[];
}
function add<T extends Identity>(index:Map<string,T[]>,row:T){
    const k=key(row.institutionName,row.city,row.state),existing=index.get(k)??[];
    existing.push(row);index.set(k,existing);
}
const facilityIndex=new Map<string,NonrankedCampusFacilityGap6[]>();
const mediaIndex=new Map<string,NonrankedCampusMediaReference[]>();
const types=new Set(['library','learning','support','residence']);
for(const row of facilities.institutions){
    if(row.items.length===1&&row.items.every(i=>types.has(i.kind)&&i.reviewedOn===facilities.reviewedOn&&i.title.trim()&&i.detail.trim()&&allowed(row,i.sourceUrl,true)))add(facilityIndex,row);
}
for(const row of media.rows){
    if(!allowed(row,row.sourceUrl))continue;
    const u=https(row.sourceUrl)!;
    const valid=row.kind==='photo-document'?/\.pdf$/i.test(u.pathname)&&/^#page=[1-9]\d{0,3}$/.test(u.hash):
        ['photo-gallery','campus-tour-page','institution-video-page'].includes(row.kind)&&!u.hash&&!/\.(pdf|jpe?g|png|gif|webp|svg|mp4|webm|mp3|wav)$/i.test(u.pathname);
    if(valid&&row.title.trim()&&row.sourceScope.trim())add(mediaIndex,row);
}
/** Admin facility records stay authoritative. Source-only reference does not set operational data. */
export function getNonrankedCampusFacilityGap6(profile:Profile):NonrankedCampusFacilityGap6|null{
    if(hasAdminFacilities(profile))return null;
    const row=findMatches(profile,facilityIndex)[0];
    if(!row)return null;
    const hostel=profile.hostelAvailable===true||[profile.hostelFeeRange?.min,profile.hostelFeeRange?.max].some(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0);
    const items=hostel?row.items.filter(i=>i.kind!=='residence'):row.items;
    return items.length?{...row,items}:null;
}
/** Link original sources only, never serve or embed photos, video, or remote iframes. */
export function getNonrankedCampusMediaReferences(profile:Profile):NonrankedCampusMediaReference[]{
    return findMatches(profile,mediaIndex);
}
export const nonrankedCampusMediaReviewedOn=media.reviewedOn;
