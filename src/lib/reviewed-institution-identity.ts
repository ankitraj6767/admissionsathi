/** Exact compatibility for reviewed institutional identities, not generic alias matching. */
const escapeRegex=(value:string)=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export const REVIEWED_SOURCE_DEMO_PATTERN=/\b(?:demo(?:nstration)?|illustrative|sample|seed(?:ed)?)\b/i;
export function rankedSourceMarker(sourceId:string,url:string):string {
    return '('+sourceId+'): '+url+'.';
}
/** Only the two verified historical/new NIRF importer delimiters are equivalent.
 * Exact URL, source ID, terminal period and token boundaries remain mandatory.
 * A rank-neutral identity marker must match the entire issuer + campus text.
 */
export function reviewedSourceMarkerPattern(sourceId:string,exactMarker:string):RegExp {
    const rankedPrefix='('+sourceId+'): ';
    const ranked=exactMarker.startsWith(rankedPrefix)&&/^https:\/\/www\.nirfindia\.org\/Rankings\/2025\/[A-Za-z]+Ranking\.html\.$/.test(exactMarker.slice(rankedPrefix.length));
    const pattern=ranked?escapeRegex('('+sourceId+')')+'[:,] '+escapeRegex(exactMarker.slice(rankedPrefix.length)):escapeRegex(exactMarker);
    return new RegExp('(?:^|\\s)'+pattern+'(?=\\s|$)');
}
export function hasReviewedSourceMarker(note:unknown,sourceId:string,exactMarker:string):boolean {
    return typeof note==='string'&&!REVIEWED_SOURCE_DEMO_PATTERN.test(note)&&reviewedSourceMarkerPattern(sourceId,exactMarker).test(note);
}
type ReviewedIdentity={sourceId:string;name:string;city:string;state:string;website:string;ownership:string};
type CollegeIdentity={name:string;cityName?:string|null;stateName?:string|null;ownership?:string|null;contact?:{website?:string|null}|null;dataSourceNote?:string|null};
/** Exact legacy public display name, confirmed on the live public overview; no fuzzy aliases. */
export function reviewedInstitutionNames(identity:ReviewedIdentity):readonly string[] {
    if(identity.sourceId==='IR-D-C-45654'&&identity.name==='Christian Medical College'&&identity.city==='Vellore'&&
       identity.state==='Tamil Nadu'&&identity.website==='https://www.cmch-vellore.edu/'&&identity.ownership==='Private'){
        return ['Christian Medical College','Christian Medical College, Vellore'];
    }
    return [identity.name];
}
export function matchesReviewedInstitutionIdentity(college:CollegeIdentity,i:ReviewedIdentity,exactMarker:string):boolean{
    return reviewedInstitutionNames(i).includes(college.name)&&college.cityName===i.city&&college.stateName===i.state&&
        college.ownership===i.ownership&&college.contact?.website===i.website&&hasReviewedSourceMarker(college.dataSourceNote,i.sourceId,exactMarker);
}
