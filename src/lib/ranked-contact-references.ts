import 'server-only';
import data from '../../data/verified/ranked-contact-references-6.json';

export type RankedContactReference=typeof data.rows[number];
type CollegeIdentity={
    name:string;
    cityName?:string|null;
    stateName?:string|null;
    status?:string;
    isDeleted?:boolean;
    contact?:{website?:string|null}|null;
    dataSourceNote?:string|null;
};
const exactKey=(name:string,city:string,state:string)=>JSON.stringify([name,city,state]);
const byIdentity=new Map<string,RankedContactReference[]>();
const host=(url:URL)=>url.hostname.replace(/^www\./,'');
function sameWebsite(a?:string|null,b?:string|null):boolean{
    if(!a||!b)return false;
    try{
        const x=new URL(a),y=new URL(b);
        return [x,y].every(u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash)
            &&host(x)===host(y)&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search;
    }catch{return false;}
}
function sourceLinkAllowed(row:RankedContactReference){
    try{
        const u=new URL(row.sourceUrl),domain=host(new URL(row.officialWebsite));
        const sameIssuer=(d:string)=>d===domain||d.endsWith('.'+domain);
        return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search&&sameIssuer(host(u))
            &&(!u.hash||(/\.pdf$/i.test(u.pathname)&&/^#page=[1-9]\d{0,3}$/.test(u.hash)))
            &&(!row.email||(/^[a-z0-9._-]+@[a-z0-9.-]+$/.test(row.email)&&sameIssuer(row.email.split('@')[1]!)))
            &&(!row.phone||/^\+91(?:(?:431|542|661|326|824|141|771|294|671|612)\d{7}|(?:1905|1262)\d{6})$/.test(row.phone));
    }catch{return false;}
}
for(const row of data.rows){
    if(!sourceLinkAllowed(row))continue;
    const key=exactKey(row.institutionName,row.city,row.state),existing=byIdentity.get(key)??[];
    existing.push(row);byIdentity.set(key,existing);
}
/** Separate published official office references, not a replacement for admin contacts. */
export function getRankedContactReferences(college:CollegeIdentity):RankedContactReference[]{
    const {name,cityName,stateName,dataSourceNote}=college;
    if(college.status!=='published'||college.isDeleted!==false||!cityName||!stateName||typeof dataSourceNote!=='string'
        ||/demonstration data|demo data|illustrative samples?|synthetic data/i.test(dataSourceNote))return [];
    const candidates=byIdentity.get(exactKey(name,cityName,stateName))??[];
    const matches=candidates.filter(row=>{
        if(!sameWebsite(college.contact?.website,row.officialWebsite))return false;
        return [': ', ', '].some(delimiter=>{
            const marker='('+row.sourceId+')'+delimiter+row.rankingSource;
            const pos=dataSourceNote.indexOf(marker);
            return pos>=0&&/^(?:$|\s|[.;](?:\s|$))/.test(dataSourceNote.slice(pos+marker.length));
        });
    });
    return matches.length===1?matches:[];
}
export const rankedContactReferencesReviewedOn=data.reviewedOn;
