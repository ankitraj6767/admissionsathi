import 'server-only';
import data from '../../data/verified/ranked-campus-media-4.json';
import data5 from '../../data/verified/ranked-campus-media-5.json';
import data6 from '../../data/verified/ranked-campus-media-6.json';
import data7 from '../../data/verified/ranked-campus-media-7.json';
import data8 from '../../data/verified/ranked-campus-media-8.json';
import data9 from '../../data/verified/ranked-campus-media-9.json';
import data10 from '../../data/verified/ranked-campus-media-10.json';
import data11 from '../../data/verified/ranked-campus-media-11.json';
import {createHash} from 'node:crypto';
import cohort3 from '../../data/verified/nirf-2025-cohort-3.json';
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
// Cohort7 retains exact historical issuer pages and one named campus-tour page.
const approved7Ids=new Set(['IR-M-U-1006','IR-O-U-0392','IR-G-U-0060','IR-L-U-1035','IR-E-U-0197']);
const cohort7Pin='3f1aa36d81f3ebbfe9e0428ee2faf32fddcd9be18b9b48b89d7628ec66fe1136';
export function validateRankedCampusMedia7(value:typeof data7):boolean{
    if(!validateRankedCampusMedia6(data6)||value.schemaVersion!==1||value.reviewedOn!=='2026-12-28'||value.rows.length!==5
        ||createHash('sha256').update(JSON.stringify(value,null,2)+'\n').digest('hex')!==cohort7Pin)return false;
    const previousIds=new Set([...existingIds,...reviewed5.map(r=>r.sourceId),...reviewed6.map(r=>r.sourceId)]);
    const ids=new Set<string>(),urls=new Set<string>();
    for(const row of value.rows){
        const matches=[...cohort3.institutions,...cohort5.institutions].filter(i=>i.sourceId===row.sourceId),i=matches[0];
        if(!approved7Ids.has(row.sourceId)||previousIds.has(row.sourceId)||ids.has(row.sourceId)||urls.has(row.sourceUrl)
            ||!i||matches.length!==1||i.name!==row.institutionName||i.city!==row.city||i.state!==row.state
            ||i.ownership!==row.ownership||i.website!==row.officialWebsite||i.rankingSource!==row.rankingSource
            ||row.kind!==(row.sourceId==='IR-E-U-0197'?'campus-tour-page':'photo-document')||!sourceLinkAllowed(row))return false;
        ids.add(row.sourceId);urls.add(row.sourceUrl);
    }
    return true;
}
const reviewed7=validateRankedCampusMedia7(data7)?data7.rows:[];
// Cohort8 adds four exact historical issuer photograph-document pages only.
const approved8Ids=new Set(['IR-P-U-0085','IR-C-C-8308','IR-D-U-0686','IR-P-C-30858']);
const cohort8Pin='43f1554543ea8311e08b2c5ae21eb5c41602160a8717f500a9aa202d0706b0c5';
export function validateRankedCampusMedia8(value:typeof data8):boolean{
    if(!validateRankedCampusMedia7(data7)||value.schemaVersion!==1||value.reviewedOn!=='2026-12-28'||value.rows.length!==4
        ||createHash('sha256').update(JSON.stringify(value,null,2)+'\n').digest('hex')!==cohort8Pin)return false;
    const previousIds=new Set([...existingIds,...reviewed5.map(r=>r.sourceId),...reviewed6.map(r=>r.sourceId),...reviewed7.map(r=>r.sourceId)]);
    const ids=new Set<string>(),urls=new Set<string>();
    for(const row of value.rows){
        const matches=[...cohort3.institutions,...cohort5.institutions].filter(i=>i.sourceId===row.sourceId),i=matches[0];
        if(!approved8Ids.has(row.sourceId)||previousIds.has(row.sourceId)||ids.has(row.sourceId)||urls.has(row.sourceUrl)
            ||!i||matches.length!==1||i.name!==row.institutionName||i.city!==row.city||i.state!==row.state
            ||i.ownership!==row.ownership||i.website!==row.officialWebsite||i.rankingSource!==row.rankingSource
            ||row.kind!=='photo-document'||!sourceLinkAllowed(row))return false;
        ids.add(row.sourceId);urls.add(row.sourceUrl);
    }
    return true;
}
const reviewed8=validateRankedCampusMedia8(data8)?data8.rows:[];
// Cohort9 adds four named historical buildings with literal issuer PDF pages.
const approved9Ids=new Set(['IR-P-I-1077','IR-C-C-41124','IR-G-U-0518','IR-N-C-28507']);
const cohort9Pin='1c0e06861e6f578c4a77f54e8c94c8d39cd579b28c2eefd76b2b7fa051efe6a6';
export function validateRankedCampusMedia9(value:typeof data9):boolean{
    if(!validateRankedCampusMedia8(data8)||value.schemaVersion!==1||value.reviewedOn!=='2026-12-28'||value.rows.length!==4
        ||createHash('sha256').update(JSON.stringify(value,null,2)+'\n').digest('hex')!==cohort9Pin)return false;
    const previousIds=new Set([...existingIds,...reviewed5.map(r=>r.sourceId),...reviewed6.map(r=>r.sourceId),...reviewed7.map(r=>r.sourceId),...reviewed8.map(r=>r.sourceId)]);
    const ids=new Set<string>(),urls=new Set<string>();
    for(const row of value.rows){
        const matches=cohort2.institutions.filter(i=>i.sourceId===row.sourceId),i=matches[0];
        if(!approved9Ids.has(row.sourceId)||previousIds.has(row.sourceId)||ids.has(row.sourceId)||urls.has(row.sourceUrl)
            ||!i||matches.length!==1||i.name!==row.institutionName||i.city!==row.city||i.state!==row.state
            ||i.ownership!==row.ownership||i.website!==row.officialWebsite||i.rankingSource!==row.rankingSource
            ||row.kind!=='photo-document'||!sourceLinkAllowed(row))return false;
        ids.add(row.sourceId);urls.add(row.sourceUrl);
    }
    return true;
}
const reviewed9=validateRankedCampusMedia9(data9)?data9.rows:[];
// Cohort10 retains two historical photo-document pages and one institution photo-gallery post.
const approved10Ids=new Set(['IR-O-U-0136','IR-C-C-41035','IR-P-S-58036']);
const cohort10Pin='7fe5179096498c229d53f7ff06dac1f62dc97caf759f26242e1eb4495963de28';
export function validateRankedCampusMedia10(value:typeof data10):boolean{
    if(!validateRankedCampusMedia9(data9)||value.schemaVersion!==1||value.reviewedOn!=='2026-12-28'||value.rows.length!==3
        ||createHash('sha256').update(JSON.stringify(value,null,2)+'\n').digest('hex')!==cohort10Pin)return false;
    const previousIds=new Set([...existingIds,...reviewed5.map(r=>r.sourceId),...reviewed6.map(r=>r.sourceId),...reviewed7.map(r=>r.sourceId),...reviewed8.map(r=>r.sourceId),...reviewed9.map(r=>r.sourceId)]);
    const ids=new Set<string>(),urls=new Set<string>();
    for(const row of value.rows){
        const matches=cohort5.institutions.filter(i=>i.sourceId===row.sourceId),i=matches[0];
        if(!approved10Ids.has(row.sourceId)||previousIds.has(row.sourceId)||ids.has(row.sourceId)||urls.has(row.sourceUrl)
            ||!i||matches.length!==1||i.name!==row.institutionName||i.city!==row.city||i.state!==row.state
            ||i.ownership!==row.ownership||i.website!==row.officialWebsite||i.rankingSource!==row.rankingSource
            ||row.kind!==(row.sourceId==='IR-P-S-58036'?'photo-gallery':'photo-document')||!sourceLinkAllowed(row))return false;
        ids.add(row.sourceId);urls.add(row.sourceUrl);
    }
    return true;
}
const reviewed10=validateRankedCampusMedia10(data10)?data10.rows:[];
// Cohort11 adds three exact historical issuer PDF photograph pages, not local media.
const approved11Ids=new Set(['IR-G-U-0171','IR-G-U-0087','IR-P-C-35006']);
const cohort11Pin='e55fd37b6156afca01333c444fa7f1c23bb519df5de4189dcbb21ffeff5245dd';
export function validateRankedCampusMedia11(value:typeof data11):boolean{
    if(!validateRankedCampusMedia10(data10)||value.schemaVersion!==1||value.reviewedOn!=='2026-12-28'||value.rows.length!==3
        ||createHash('sha256').update(JSON.stringify(value,null,2)+'\n').digest('hex')!==cohort11Pin)return false;
    const previousIds=new Set([...existingIds,...reviewed5.map(r=>r.sourceId),...reviewed6.map(r=>r.sourceId),...reviewed7.map(r=>r.sourceId),...reviewed8.map(r=>r.sourceId),...reviewed9.map(r=>r.sourceId),...reviewed10.map(r=>r.sourceId)]);
    const ids=new Set<string>(),urls=new Set<string>();
    for(const row of value.rows){
        const matches=[...cohort2.institutions,...cohort5.institutions].filter(i=>i.sourceId===row.sourceId),i=matches[0];
        if(!approved11Ids.has(row.sourceId)||previousIds.has(row.sourceId)||ids.has(row.sourceId)||urls.has(row.sourceUrl)
            ||!i||matches.length!==1||i.name!==row.institutionName||i.city!==row.city||i.state!==row.state
            ||i.ownership!==row.ownership||i.website!==row.officialWebsite||i.rankingSource!==row.rankingSource
            ||row.kind!=='photo-document'||!sourceLinkAllowed(row))return false;
        ids.add(row.sourceId);urls.add(row.sourceUrl);
    }
    return true;
}
const reviewed11=validateRankedCampusMedia11(data11)?data11.rows:[];
export function getRankedCampusMediaReviewedOn(row:RankedCampusMedia){
    return reviewed11.includes(row)?data11.reviewedOn:reviewed10.includes(row)?data10.reviewedOn:reviewed9.includes(row)?data9.reviewedOn:reviewed8.includes(row)?data8.reviewedOn:reviewed7.includes(row)?data7.reviewedOn:reviewed6.includes(row)?data6.reviewedOn:reviewed5.includes(row)?data5.reviewedOn:data.reviewedOn;
}
for(const row of [...data.rows,...reviewed5,...reviewed6,...reviewed7,...reviewed8,...reviewed9,...reviewed10,...reviewed11]){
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
