import 'server-only';
import data from '../../data/verified/institution-scholarship-sources-6.json';
import {hasReviewedSourceMarker,rankedSourceMarker} from './reviewed-institution-identity';

export type InstitutionScholarshipSourceCohort6=typeof data.rows[number];
type Identity={name:string;cityName?:string|null;stateName?:string|null;ownership?:string|null;status?:string;isDeleted?:boolean;contact?:{website?:string|null}|null;dataSourceNote?:string|null};
const host=(u:URL)=>u.hostname.replace(/^www\./,'');
function safeUrl(raw:string){try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null;}catch{return null;}}
function sameWebsite(a?:string|null,b?:string|null){
    if(!a||!b)return false;
    const x=safeUrl(a),y=safeUrl(b);
    return Boolean(x&&y&&!x.hash&&!y.hash&&host(x)===host(y)&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search);
}
function validReference(r:InstitutionScholarshipSourceCohort6){
    const u=safeUrl(r.sourceUrl),w=safeUrl(r.officialWebsite);
    if(!u||!w||!(host(u)===host(w)||host(u).endsWith('.'+host(w)))||!r.reviewNote||!r.cycleLabel||!r.sourceKind)return false;
    if(u.hash&&(!/^#page=[1-9]\d{0,3}$/.test(u.hash)||!u.pathname.toLowerCase().endsWith('.pdf')))return false;
    if(u.search&&!((r.sourceId==='IR-C-C-43671'&&u.pathname==='/'&&u.search==='?page_id=2237')||(r.sourceId==='IR-C-C-43646'&&u.pathname==='/'&&u.search==='?page_id=1844')))return false;
    return /^IR-[A-Z]-[A-Z]+-\d+$/.test(r.sourceId)&&/^https:\/\/www\.nirfindia\.org\/Rankings\/2025\/[A-Za-z]+Ranking\.html$/.test(r.rankingSource);
}
const reviewed=data.rows.filter(validReference);
export function getInstitutionScholarshipSourcesCohort6(college:Identity):InstitutionScholarshipSourceCohort6[]{
    if(college.status!=='published'||college.isDeleted!==false)return [];
    const matches=reviewed.filter(r=>college.name===r.institutionName&&college.cityName===r.city&&college.stateName===r.state&&college.ownership===r.ownership
        &&sameWebsite(college.contact?.website,r.officialWebsite)&&hasReviewedSourceMarker(college.dataSourceNote,r.sourceId,rankedSourceMarker(r.sourceId,r.rankingSource)));
    return matches.length===1?matches:[];
}
export const institutionScholarshipSourcesCohort6ReviewedOn=data.reviewedOn;
