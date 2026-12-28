import 'server-only';
import {createHash} from 'node:crypto';
import data from '../../data/verified/nonranked-campus-media-7.json';
import previous1 from '../../data/verified/nonranked-campus-media-1.json';
import previous2 from '../../data/verified/nonranked-campus-media-2.json';
import previous3 from '../../data/verified/nonranked-campus-media-3.json';
import previous4 from '../../data/verified/nonranked-campus-media-4.json';
import previous5 from '../../data/verified/nonranked-campus-media-5.json';
import previous6 from '../../data/verified/nonranked-campus-media-6.json';
import identities2 from '../../data/verified/official-institution-identities-2.json';
import identities3 from '../../data/verified/official-institution-identities-3.json';
import identities4 from '../../data/verified/official-institution-identities-4.json';
import type {NonrankedCampusMediaReference} from './nonranked-campus-references';

type Profile=Parameters<typeof import('./nonranked-campus-references').getNonrankedCampusMediaReferences>[0];
type Row=typeof data.rows[number];
const identityKey=(name:string,city:string,state:string)=>JSON.stringify([name,city,state]);
const approved=new Set(["issuer-iit-tirupati", "issuer-nit-andhra-pradesh"]);
const priorIds=new Set([...previous1.rows,...previous2.rows,...previous3.rows,...previous4.rows,...previous5.rows,...previous6.rows].map(row=>row.sourceId));
const host=(u:URL)=>u.hostname.replace(/^www\./,'');
const pin='a579c011447990ac53f1abafffb4b9fa8e34a1f925a775f4044951be77b55cf6';
function safeHttps(raw:string){
    try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null;}catch{return null;}
}
function website(a?:string|null,b?:string|null){
    const x=a?safeHttps(a):null,y=b?safeHttps(b):null;
    return Boolean(x&&y&&!x.hash&&!y.hash&&host(x)===host(y)&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search);
}
function sourceAllowed(row:Row){
    const u=safeHttps(row.sourceUrl),base=safeHttps(row.officialWebsite);
    return Boolean(u&&base&&!u.search&&(host(u)===host(base)||host(u).endsWith('.'+host(base)))
        &&row.kind==='photo-document'&&/\.pdf$/i.test(u.pathname)&&/^#page=[1-9]\d{0,3}$/.test(u.hash));
}
export function validateNonrankedCampusMedia7(manifest:typeof data){
    if(manifest.schemaVersion!==1||manifest.reviewedOn!=='2026-12-28'||manifest.rows.length!==2
        ||createHash('sha256').update(JSON.stringify(manifest,null,2)+'\n').digest('hex')!==pin)return false;
    const identities=[...identities2.institutions,...identities3.institutions,...identities4.institutions];
    const ids=new Set<string>(),keys=new Set<string>(),urls=new Set<string>();
    for(const row of manifest.rows){
        const matches=identities.filter(i=>i.sourceId===row.sourceId),i=matches[0];
        const key=identityKey(row.institutionName,row.city,row.state);
        if(!approved.has(row.sourceId)||priorIds.has(row.sourceId)||ids.has(row.sourceId)||keys.has(key)||urls.has(row.sourceUrl)
            ||matches.length!==1||!i||i.name!==row.institutionName||i.city!==row.city||i.state!==row.state||i.ownership!==row.ownership
            ||i.website!==row.officialWebsite||i.governmentSource!==row.governmentSource||i.locationSource!==row.locationSource
            ||!row.title.trim()||!row.sourceScope.trim()||!sourceAllowed(row))return false;
        ids.add(row.sourceId);keys.add(key);urls.add(row.sourceUrl);
    }
    return true;
}
const rows=validateNonrankedCampusMedia7(data)?data.rows:[];
/** Exact institution source documents only; no current facilities, local media or remote embeds. */
export function getNonrankedCampusMediaReferencesCohort7(profile:Profile):NonrankedCampusMediaReference[]{
    const {name,cityName,stateName,dataSourceNote}=profile;
    if(profile.status!=='published'||profile.isDeleted!==false||!cityName||!stateName||typeof dataSourceNote!=='string'
        ||/demonstration data|demo data|development sample|illustrative samples?|synthetic data/i.test(dataSourceNote))return [];
    const key=identityKey(name,cityName,stateName);
    const matches=rows.filter(r=>identityKey(r.institutionName,r.city,r.state)===key&&profile.ownership===r.ownership&&website(profile.contact?.website,r.officialWebsite)
        &&dataSourceNote==='Official institution identity ('+r.sourceId+'): '+r.governmentSource+'. Campus: '+r.locationSource+'. Rank and other metrics not verified.');
    return matches.length===1?matches:[];
}
export const nonrankedCampusMediaCohort7ReviewedOn=data.reviewedOn;
