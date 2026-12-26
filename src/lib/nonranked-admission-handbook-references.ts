import 'server-only';
import data from '../../data/verified/nonranked-admission-handbook-references-1.json';

export type NonrankedAdmissionHandbookReference=typeof data.rows[number];
type Identity={name:string;cityName?:string|null;stateName?:string|null;ownership?:string|null;status?:string;isDeleted?:boolean;contact?:{website?:string|null}|null;dataSourceNote?:string|null};
const host=(u:URL)=>u.hostname.replace(/^www\./,'');
function safeUrl(raw:string){try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null;}catch{return null;}}
function sameWebsite(a?:string|null,b?:string|null){
    if(!a||!b)return false;
    const x=safeUrl(a),y=safeUrl(b);
    return Boolean(x&&y&&!x.hash&&!y.hash&&host(x)===host(y)&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search);
}
function validReference(r:NonrankedAdmissionHandbookReference){
    const u=safeUrl(r.sourceUrl),w=safeUrl(r.officialWebsite);
    if(!u||!w||host(u)!==host(w)||!r.summary||!r.limitation||!r.programmeScope||!['prospectus','prospectus-index','reporting-guide','admission-guidance'].includes(r.kind))return false;
    if(u.hash&&(!/^#page=[1-9]\d{0,3}$/.test(u.hash)||!u.pathname.toLowerCase().endsWith('.pdf')))return false;
    if(u.search&&!((r.sourceId==='issuer-nit-andhra-pradesh'&&u.pathname==='/main/btech.php'&&u.search==='?search=2026')
        ||(r.sourceId==='issuer-shaheed-mahendra-karma-vishwavidyalaya'&&u.pathname==='/en/page/admission-details.aspx'&&u.search==='?tag=MzI%3D')))return false;
    return r.cycle==='Not dated on source'||/^2026(?:–(?:27|28|30))?$/.test(r.cycle);
}
const reviewed=data.rows.filter(validReference);
export function getNonrankedAdmissionHandbookReference(college:Identity):NonrankedAdmissionHandbookReference|null{
    if(college.status!=='published'||college.isDeleted!==false)return null;
    const matches=reviewed.filter(r=>college.name===r.institutionName&&college.cityName===r.city&&college.stateName===r.state&&college.ownership===r.ownership
        &&sameWebsite(college.contact?.website,r.officialWebsite)&&college.dataSourceNote===r.sourceNote);
    return matches.length===1?matches[0]:null;
}
export const nonrankedAdmissionHandbookReviewedOn=data.reviewedOn;
