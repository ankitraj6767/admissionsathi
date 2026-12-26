import 'server-only';
import data from '../../data/verified/ranked-campus-services-2.json';

export type RankedCampusService=typeof data.rows[number];
type CollegeIdentity={
    name:string;
    cityName?:string|null;
    stateName?:string|null;
    status?:string;
    isDeleted?:boolean;
    contact?:{website?:string|null}|null;
    dataSourceNote?:string|null;
    facilities?:readonly string[]|null;
    hostelAvailable?:boolean|null;
    hostelFeeRange?:{min?:number|null;max?:number|null}|null;
};
const exactKey=(name:string,city:string,state:string)=>JSON.stringify([name,city,state]);
const byIdentity=new Map<string,RankedCampusService[]>();
const host=(url:URL)=>url.hostname.replace(/^www\./,'');
function sameWebsite(a?:string|null,b?:string|null):boolean{
    if(!a||!b)return false;
    try{
        const x=new URL(a),y=new URL(b);
        return [x,y].every(u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash)
            &&host(x)===host(y)&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search;
    }catch{return false;}
}
function sourceLinkAllowed(row:RankedCampusService){
    try{
        const u=new URL(row.sourceUrl),domain=host(new URL(row.officialWebsite));
        return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&
            (host(u)===domain||host(u).endsWith('.'+domain))&&!u.search
            &&(!u.hash||/^#page=[1-9]\d{0,3}$/.test(u.hash));
    }catch{return false;}
}
for(const row of data.rows){
    if(!sourceLinkAllowed(row))continue;
    const key=exactKey(row.institutionName,row.city,row.state),existing=byIdentity.get(key)??[];
    existing.push(row);byIdentity.set(key,existing);
}
/** Source-only institution service references, not an availability guarantee. */
export function getRankedCampusServices(college:CollegeIdentity):RankedCampusService[]{
    const {name,cityName,stateName,dataSourceNote}=college;
    if(college.facilities?.some(f=>typeof f==='string'&&Boolean(f.trim())))return [];
    if(college.hostelAvailable===true||[college.hostelFeeRange?.min,college.hostelFeeRange?.max].some(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0))return [];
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
export const rankedCampusServicesReviewedOn=data.reviewedOn;
