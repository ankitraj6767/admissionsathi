import 'server-only';
import data from '../../data/verified/ranked-campus-library-evidence-10.json';
import {hasReviewedSourceMarker,rankedSourceMarker} from './reviewed-institution-identity';

export type RankedCampusLibraryEvidenceCohort10=typeof data.rows[number];
type Identity={name:string;cityName?:string|null;stateName?:string|null;ownership?:string|null;status?:string;isDeleted?:boolean;contact?:{website?:string|null}|null;dataSourceNote?:string|null;facilities?:readonly string[]|null;hostelAvailable?:boolean|null;hostelFeeRange?:{min?:number|null;max?:number|null}|null};
const host=(u:URL)=>u.hostname.replace(/^www\./,'');
function safeUrl(raw:string){try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null;}catch{return null;}}
function sameWebsite(a?:string|null,b?:string|null){
    if(!a||!b)return false;
    const x=safeUrl(a),y=safeUrl(b);
    return Boolean(x&&y&&!x.hash&&!y.hash&&host(x)===host(y)&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search);
}
function validReference(r:RankedCampusLibraryEvidenceCohort10){
    const u=safeUrl(r.sourceUrl),w=safeUrl(r.officialWebsite);
    if(!u||!w||!r.reviewNote||!r.campusScope||!r.sourceKind)return false;
    const exceptionalSource=
        (r.sourceId==='IR-A-U-0626'&&host(w)==='spabhopal.ac.in'&&r.sourceUrl==='https://library.spab.ac.in/Home.html')
        ||(r.sourceId==='IR-P-U-0380'&&host(w)==='niper.ac.in'&&r.sourceUrl==='https://www.pharmaceuticals.gov.in/sites/default/files/Final-Upgrading%20NIPERs%20to%20meet%20evolving%20needs%20of%20Pharmaceutical%20business%20and%20NIPERs%20in%20top%2050%20in%20world%20ranking.pdf#page=56')
        ||(r.sourceId==='IR-L-U-0511'&&host(w)==='rmlnlu.ac.in'&&r.sourceUrl==='https://clat2026.consortiumofnlus.ac.in/clat-2026/nlus/brochure/RMLNLU.pdf#page=1')
        ||(r.sourceId==='IR-C-C-6502'&&host(w)==='kmcpgs.py.gov.in'&&r.sourceUrl==='https://dhte.py.gov.in/sites/default/files/aaac-report.pdf#page=62');
    const issuerAllowed=host(u)===host(w)||host(u).endsWith('.'+host(w))||exceptionalSource;
    if(!issuerAllowed)return false;
    if(u.hash&&(!/^#page=[1-9]\d{0,3}$/.test(u.hash)||!u.pathname.toLowerCase().endsWith('.pdf')))return false;
    if(u.search&&!(r.sourceId==='IR-E-U-0619'&&u.pathname==='/page_details.php'&&u.search==='?page=a-chronology-of-notable-events'))return false;
    return /^IR-[A-Z]-[A-Z]+-\d+$/.test(r.sourceId)&&/^https:\/\/www\.nirfindia\.org\/Rankings\/2025\/[A-Za-z]+Ranking\.html$/.test(r.rankingSource);
}
const reviewed=data.rows.filter(validReference);
/** Source-only reference, with the existing admin facility precedence. */
export function getRankedCampusLibraryEvidenceCohort10(college:Identity):RankedCampusLibraryEvidenceCohort10[]{
    if(college.status!=='published'||college.isDeleted!==false)return [];
    if(college.facilities?.some(f=>typeof f==='string'&&Boolean(f.trim())))return [];
    if(college.hostelAvailable===true||[college.hostelFeeRange?.min,college.hostelFeeRange?.max].some(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0))return [];
    const matches=reviewed.filter(r=>college.name===r.institutionName&&college.cityName===r.city&&college.stateName===r.state&&college.ownership===r.ownership
        &&sameWebsite(college.contact?.website,r.officialWebsite)&&hasReviewedSourceMarker(college.dataSourceNote,r.sourceId,rankedSourceMarker(r.sourceId,r.rankingSource)));
    return matches.length===1?matches:[];
}
export const rankedCampusLibraryEvidenceCohort10ReviewedOn=data.reviewedOn;
