import 'server-only';
import data from '../../data/verified/ranked-campus-library-evidence-3.json';
import {hasReviewedSourceMarker,rankedSourceMarker} from './reviewed-institution-identity';

export type RankedCampusLibraryEvidenceCohort3=typeof data.rows[number];
type Identity={name:string;cityName?:string|null;stateName?:string|null;ownership?:string|null;status?:string;isDeleted?:boolean;contact?:{website?:string|null}|null;dataSourceNote?:string|null;facilities?:readonly string[]|null;hostelAvailable?:boolean|null;hostelFeeRange?:{min?:number|null;max?:number|null}|null};
const host=(u:URL)=>u.hostname.replace(/^www\./,'');
function safeUrl(raw:string){try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null;}catch{return null;}}
function sameWebsite(a?:string|null,b?:string|null){
    if(!a||!b)return false;
    const x=safeUrl(a),y=safeUrl(b);
    return Boolean(x&&y&&!x.hash&&!y.hash&&host(x)===host(y)&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search);
}
function validReference(r:RankedCampusLibraryEvidenceCohort3){
    const u=safeUrl(r.sourceUrl),w=safeUrl(r.officialWebsite);
    if(!u||!w||!r.reviewNote||!r.campusScope||!r.sourceKind)return false;
    const issuerAllowed=host(u)===host(w)||host(u).endsWith('.'+host(w))
        ||(r.sourceId==='IR-E-I-1074'&&host(w)==='home.iitd.ac.in'&&host(u)==='library.iitd.ac.in');
    if(!issuerAllowed)return false;
    if(u.hash&&(!/^#page=[1-9]\d{0,3}$/.test(u.hash)||!u.pathname.toLowerCase().endsWith('.pdf')))return false;
    if(u.search&&!((r.sourceId==='IR-D-N-15'&&u.pathname==='/index.php'&&u.search==='?Itemid=623&id=6667&lang=hi&option=com_content&view=article')
        ||(r.sourceId==='IR-D-U-0079'&&u.pathname==='/PGIMER_PORTAL/PGIMERPORTAL/GlobalPages/JSP/Page_Data.jsp'&&u.search==='?dep_id=5760')))return false;
    return /^IR-[A-Z]-[A-Z]+-\d+$/.test(r.sourceId)&&/^https:\/\/www\.nirfindia\.org\/Rankings\/2025\/[A-Za-z]+Ranking\.html$/.test(r.rankingSource);
}
const reviewed=data.rows.filter(validReference);
/** Source-only reference, with the existing admin facility precedence. */
export function getRankedCampusLibraryEvidenceCohort3(college:Identity):RankedCampusLibraryEvidenceCohort3[]{
    if(college.status!=='published'||college.isDeleted!==false)return [];
    if(college.facilities?.some(f=>typeof f==='string'&&Boolean(f.trim())))return [];
    if(college.hostelAvailable===true||[college.hostelFeeRange?.min,college.hostelFeeRange?.max].some(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0))return [];
    const matches=reviewed.filter(r=>college.name===r.institutionName&&college.cityName===r.city&&college.stateName===r.state&&college.ownership===r.ownership
        &&sameWebsite(college.contact?.website,r.officialWebsite)&&hasReviewedSourceMarker(college.dataSourceNote,r.sourceId,rankedSourceMarker(r.sourceId,r.rankingSource)));
    return matches.length===1?matches:[];
}
export const rankedCampusLibraryEvidenceCohort3ReviewedOn=data.reviewedOn;
