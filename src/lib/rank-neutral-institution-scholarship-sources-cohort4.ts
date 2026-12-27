import 'server-only';
import data from '../../data/verified/rank-neutral-institution-scholarship-sources-4.json';

export type RankNeutralInstitutionScholarshipSourceCohort4=typeof data.rows[number];
type Identity={name:string;cityName?:string|null;stateName?:string|null;ownership?:string|null;status?:string;isDeleted?:boolean;contact?:{website?:string|null}|null;dataSourceNote?:string|null};
const host=(u:URL)=>u.hostname.replace(/^www\./,'');
function safeUrl(raw:string){try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null;}catch{return null;}}
function sameWebsite(a?:string|null,b?:string|null){
    if(!a||!b)return false;
    const x=safeUrl(a),y=safeUrl(b);
    return Boolean(x&&y&&!x.hash&&!y.hash&&host(x)===host(y)&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search);
}
function validReference(r:RankNeutralInstitutionScholarshipSourceCohort4){
    const u=safeUrl(r.sourceUrl),w=safeUrl(r.officialWebsite);
    if(!u||!w||!(host(u)===host(w)||host(u).endsWith('.'+host(w)))||!r.reviewNote||!r.cycleLabel||!r.sourceKind)return false;
    if(u.hash&&(!/^#page=[1-9]\d{0,3}$/.test(u.hash)||!u.pathname.toLowerCase().endsWith('.pdf')))return false;
    if(u.search&&!((r.sourceId==='issuer-nit-agartala'&&u.pathname==='/Userpanel/DisplayPage.aspx'&&u.search==='?ItemID=kg&page=qs')
        ||(r.sourceId==='issuer-dr-panjabrao-deshmukh-krishi-vidyapeeth'&&u.pathname==='/'&&u.search==='?page_id=90')))return false;
    return /^issuer-[a-z0-9-]+$/.test(r.sourceId);
}
const reviewed=data.rows.filter(validReference);
export function getRankNeutralInstitutionScholarshipSourcesCohort4(college:Identity):RankNeutralInstitutionScholarshipSourceCohort4[]{
    if(college.status!=='published'||college.isDeleted!==false)return [];
    const matches=reviewed.filter(r=>college.name===r.institutionName&&college.cityName===r.city&&college.stateName===r.state&&college.ownership===r.ownership
        &&sameWebsite(college.contact?.website,r.officialWebsite)&&college.dataSourceNote===r.sourceNote);
    return matches.length===1?matches:[];
}
export const rankNeutralInstitutionScholarshipSourcesCohort4ReviewedOn=data.reviewedOn;
