import 'server-only';
import data from '../../data/verified/ranked-campus-media-4.json';
import data5 from '../../data/verified/ranked-campus-media-5.json';
import data6 from '../../data/verified/ranked-campus-media-6.json';
import cohort2 from '../../data/verified/nirf-2025-cohort-2.json';
import cohort5 from '../../data/verified/nirf-2025-cohort-5.json';
import media1 from '../../data/verified/institution-media-references-1.json';
import media2 from '../../data/verified/institution-media-references-2.json';
import media3 from '../../data/verified/institution-media-references-3.json';

export type RankedCampusMedia=typeof data.rows[number];
type CollegeIdentity={
    name:string;
    cityName?:string|null;
    stateName?:string|null;
    ownership?:string|null;
    status?:string;
    isDeleted?:boolean;
    contact?:{website?:string|null}|null;
    dataSourceNote?:string|null;
};
const exactKey=(name:string,city:string,state:string)=>JSON.stringify([name,city,state]);
const byIdentity=new Map<string,RankedCampusMedia[]>();
const host=(url:URL)=>url.hostname.replace(/^www\./,'');
function sameWebsite(a?:string|null,b?:string|null):boolean{
    if(!a||!b)return false;
    try{
        const x=new URL(a),y=new URL(b);
        return [x,y].every(u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash)
            &&host(x)===host(y)&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search;
    }catch{return false;}
}
function sourceLinkAllowed(row:RankedCampusMedia){
    try{
        const u=new URL(row.sourceUrl),domain=host(new URL(row.officialWebsite));
        if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||!(host(u)===domain||host(u).endsWith('.'+domain)))return false;
        if(row.kind==='photo-document')return /\.pdf$/i.test(u.pathname)&&/^#page=[1-9]\d{0,3}$/.test(u.hash);
        return ['photo-gallery','campus-tour-page'].includes(row.kind)&&!u.hash
            &&!/\.(pdf|jpe?g|png|gif|webp|svg|mp4|webm|mp3|wav)$/i.test(u.pathname);
    }catch{return false;}
}
// Independent source-only addition: exact NIRF identity matches, no existing
// ranked/media-reference row, no arbitrary URLs or inherited review date.
const approved5Ids=new Set(['IR-A-U-0626','IR-E-U-0092','IR-E-U-0202','IR-E-U-0207']);
const identities=[...cohort2.institutions,...cohort5.institutions];
const existingIds=new Set([...data.rows,...media1.rows,...media2.rows,...media3.rows].map(row=>row.sourceId));
export function validateRankedCampusMedia5(value:typeof data5):boolean{
    if(value.schemaVersion!==1||value.reviewedOn!=='2026-12-28'||value.rows.length!==4)return false;
    const ids=new Set<string>(),urls=new Set<string>();
    for(const row of value.rows){
        const matched=identities.filter(i=>i.sourceId===row.sourceId),i=matched[0];
        const expected=data5.rows.find(r=>r.sourceId===row.sourceId);
        if(!approved5Ids.has(row.sourceId)||existingIds.has(row.sourceId)||ids.has(row.sourceId)||urls.has(row.sourceUrl)
            ||!i||matched.length!==1||i.name!==row.institutionName||i.city!==row.city||i.state!==row.state
            ||i.ownership!==row.ownership||i.website!==row.officialWebsite||i.rankingSource!==row.rankingSource
            ||!expected||JSON.stringify(row)!==JSON.stringify(expected)||!sourceLinkAllowed(row))return false;
        ids.add(row.sourceId);urls.add(row.sourceUrl);
    }
    return true;
}
const reviewed5=validateRankedCampusMedia5(data5)?data5.rows:[];
// Cohort6 is independent of earlier source-only rows; exact reviewed identity
// and provenance are retained without assigning any media license.
const approved6Ids=new Set(['IR-E-U-0906','IR-G-U-0336','IR-O-U-0050','IR-O-U-0196']);
export function validateRankedCampusMedia6(value:typeof data6):boolean{
    if(!validateRankedCampusMedia5(data5)||value.schemaVersion!==1||value.reviewedOn!=='2026-12-28'||value.rows.length!==4)return false;
    const previousIds=new Set([...existingIds,...reviewed5.map(row=>row.sourceId)]);
    const ids=new Set<string>(),urls=new Set<string>();
    for(const row of value.rows){
        const matched=cohort5.institutions.filter(i=>i.sourceId===row.sourceId),i=matched[0];
        const expected=data6.rows.find(r=>r.sourceId===row.sourceId);
        if(!approved6Ids.has(row.sourceId)||previousIds.has(row.sourceId)||ids.has(row.sourceId)||urls.has(row.sourceUrl)
            ||!i||matched.length!==1||i.name!==row.institutionName||i.city!==row.city||i.state!==row.state
            ||i.ownership!==row.ownership||i.website!==row.officialWebsite||i.rankingSource!==row.rankingSource
            ||!expected||JSON.stringify(row)!==JSON.stringify(expected)||row.kind!=='photo-document'||!sourceLinkAllowed(row))return false;
        ids.add(row.sourceId);urls.add(row.sourceUrl);
    }
    return true;
}
const reviewed6=validateRankedCampusMedia6(data6)?data6.rows:[];
export function getRankedCampusMediaReviewedOn(row:RankedCampusMedia){
    return reviewed6.includes(row)?data6.reviewedOn:reviewed5.includes(row)?data5.reviewedOn:data.reviewedOn;
}
for(const row of [...data.rows,...reviewed5,...reviewed6]){
    if(!sourceLinkAllowed(row))continue;
    const key=exactKey(row.institutionName,row.city,row.state),existing=byIdentity.get(key)??[];
    existing.push(row);byIdentity.set(key,existing);
}
/** Reviewed institutional campus source links only; never a local photo or embedded player. */
export function getRankedCampusMedia(college:CollegeIdentity):RankedCampusMedia[]{
    const {name,cityName,stateName,dataSourceNote}=college;
    if(college.status!=='published'||college.isDeleted!==false||!cityName||!stateName||typeof dataSourceNote!=='string'
        ||/demonstration data|demo data|development sample|illustrative samples?|synthetic data/i.test(dataSourceNote))return [];
    const candidates=byIdentity.get(exactKey(name,cityName,stateName))??[];
    const matches=candidates.filter(row=>{
        if(college.ownership!==row.ownership||!sameWebsite(college.contact?.website,row.officialWebsite))return false;
        return [': ', ', '].some(delimiter=>{
            const marker='('+row.sourceId+')'+delimiter+row.rankingSource;
            const pos=dataSourceNote.indexOf(marker);
            return pos>=0&&/^(?:$|\s|[.;](?:\s|$))/.test(dataSourceNote.slice(pos+marker.length));
        });
    });
    return matches.length===1?matches:[];
}
export const rankedCampusMediaReviewedOn=data.reviewedOn;
