import 'server-only';
import data from '../../data/verified/ranked-admission-notices-2.json';

export type RankedAdmissionNotice=typeof data.rows[number];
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
const byIdentity=new Map<string,RankedAdmissionNotice[]>();
const host=(url:URL)=>url.hostname.replace(/^www\./,'');
const reviewedQuery='https://academics.iitp.ac.in/index.php?Itemid=244&id=125&layout=edit&option=com_content&view=article';
function sameWebsite(a?:string|null,b?:string|null):boolean{
    if(!a||!b)return false;
    try{
        const x=new URL(a),y=new URL(b);
        return [x,y].every(u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash)
            &&host(x)===host(y)&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search;
    }catch{return false;}
}
function sourceLinkAllowed(row:RankedAdmissionNotice){
    try{
        const u=new URL(row.sourceUrl),domain=host(new URL(row.officialWebsite));
        return u.protocol==='https:'&&!u.username&&!u.password&&!u.port
            &&(!u.search||row.sourceUrl===reviewedQuery)
            &&(host(u)===domain||host(u).endsWith('.'+domain))
            &&(!u.hash||(/\.pdf$/i.test(u.pathname)&&/^#page=[1-9]\d{0,3}$/.test(u.hash)));
    }catch{return false;}
}
function validDate(value:string){
    return /^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
}
const labels=new Set(['published','revised','tentative','conditional']);
for(const row of data.rows){
    if(!sourceLinkAllowed(row)||!row.events.every(e=>validDate(e.date)&&(!e.endDate||(validDate(e.endDate)&&e.endDate>=e.date))&&labels.has(e.qualifier)))continue;
    const key=exactKey(row.institutionName,row.city,row.state),existing=byIdentity.get(key)??[];
    existing.push(row);byIdentity.set(key,existing);
}
/** Source-only institution programme notice; no operational admission status or eligibility. */
export function getRankedAdmissionNotices(college:CollegeIdentity):RankedAdmissionNotice[]{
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
export const rankedAdmissionNoticesReviewedOn=data.reviewedOn;
