import 'server-only';
import data from '../../data/verified/institution-scholarship-sources-3.json';

export type InstitutionScholarshipSourceCohort3=typeof data.rows[number];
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
const byIdentity=new Map<string,InstitutionScholarshipSourceCohort3[]>();
const reviewedPublicQueryUrls=new Set([
    'https://www.forms.puchd.ac.in/forms.php?id=6',
    'https://academics.iitp.ac.in/index.php?Itemid=254&id=70&option=com_content&view=article',
]);
const host=(url:URL)=>url.hostname.replace(/^www\./,'');
function sameWebsite(a?:string|null,b?:string|null):boolean{
    if(!a||!b)return false;
    try{
        const x=new URL(a),y=new URL(b);
        return [x,y].every(u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash)
            &&host(x)===host(y)&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search;
    }catch{return false;}
}
function sourceLinkAllowed(row:InstitutionScholarshipSourceCohort3){
    try{
        const u=new URL(row.sourceUrl),domain=host(new URL(row.officialWebsite));
        return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&
            (host(u)===domain||host(u).endsWith('.'+domain))&&(!u.search||reviewedPublicQueryUrls.has(row.sourceUrl))
            &&(!u.hash||/^#page=[1-9]\d{0,3}$/.test(u.hash));
    }catch{return false;}
}
for(const row of data.rows){
    if(!sourceLinkAllowed(row))continue;
    const key=exactKey(row.institutionName,row.city,row.state),existing=byIdentity.get(key)??[];
    existing.push(row);byIdentity.set(key,existing);
}
/** Source-only administrative and scholarship information routes; not eligibility or a grant award. */
export function getInstitutionScholarshipSourcesCohort3(college:CollegeIdentity):InstitutionScholarshipSourceCohort3[]{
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
export const institutionScholarshipSourcesCohort3ReviewedOn=data.reviewedOn;
