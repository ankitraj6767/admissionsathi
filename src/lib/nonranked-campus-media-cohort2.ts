import 'server-only';
import data from '../../data/verified/nonranked-campus-media-2.json';
import type {NonrankedCampusMediaReference} from './nonranked-campus-references';

type Profile=Parameters<typeof import('./nonranked-campus-references').getNonrankedCampusMediaReferences>[0];
type Row=typeof data.rows[number];
const key=(name:string,city:string,state:string)=>JSON.stringify([name,city,state]);
const host=(u:URL)=>u.hostname.replace(/^www\./,'');
function https(raw:string){
    try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null;}catch{return null;}
}
function website(a?:string|null,b?:string|null){
    const x=a?https(a):null,y=b?https(b):null;
    return Boolean(x&&y&&!x.hash&&!y.hash&&host(x)===host(y)&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search);
}
function sourceAllowed(row:Row){
    const u=https(row.sourceUrl),base=https(row.officialWebsite);
    if(!u||!base||u.search||!(host(u)===host(base)||host(u).endsWith('.'+host(base))))return false;
    if(row.kind==='photo-document')return /\.pdf$/i.test(u.pathname)&&/^#page=[1-9]\d{0,3}$/.test(u.hash);
    return ['photo-gallery','campus-tour-page'].includes(row.kind)&&!u.hash
        &&!/\.(pdf|jpe?g|png|gif|webp|svg|mp4|webm|mp3|wav)$/i.test(u.pathname);
}
const index=new Map<string,Row[]>();
for(const row of data.rows){
    if(!sourceAllowed(row)||!row.title.trim()||!row.sourceScope.trim())continue;
    const k=key(row.institutionName,row.city,row.state),existing=index.get(k)??[];
    existing.push(row);index.set(k,existing);
}
/** Historical or labelled campus image source pages, never image/video files or embedded players. */
export function getNonrankedCampusMediaReferencesCohort2(profile:Profile):NonrankedCampusMediaReference[]{
    const {name,cityName,stateName,dataSourceNote}=profile;
    if(profile.status!=='published'||profile.isDeleted!==false||!cityName||!stateName||typeof dataSourceNote!=='string'
        ||/demonstration data|demo data|development sample|illustrative samples?|synthetic data/i.test(dataSourceNote))return [];
    const matches=(index.get(key(name,cityName,stateName))??[]).filter(r=>
        profile.ownership===r.ownership&&website(profile.contact?.website,r.officialWebsite)
        &&dataSourceNote==='Official institution identity ('+r.sourceId+'): '+r.governmentSource+'. Campus: '+r.locationSource+'. Rank and other metrics not verified.');
    return matches.length===1?matches:[];
}
export const nonrankedCampusMediaCohort2ReviewedOn=data.reviewedOn;
