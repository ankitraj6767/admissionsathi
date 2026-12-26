import { hasReviewedSourceMarker, matchesReviewedInstitutionIdentity, rankedSourceMarker } from './reviewed-institution-identity';
import reviewed from '../../data/verified/programme-fee-evidence-3.json';
import first from '../../data/verified/programme-fee-evidence-1.json';
import second from '../../data/verified/programme-fee-evidence-2.json';
import p1 from '../../data/verified/programmes-1.json';
import p2 from '../../data/verified/programmes-2.json';
import p3 from '../../data/verified/programmes-3.json';
import mapping2 from '../../data/verified/programmes-2-mapping.json';
import mapping3 from '../../data/verified/programmes-3-mapping.json';
import c1 from '../../data/verified/nirf-2025-cohort.json';
import c2 from '../../data/verified/nirf-2025-cohort-2.json';
import c3 from '../../data/verified/nirf-2025-cohort-3.json';
import c4 from '../../data/verified/nirf-2025-cohort-4.json';
import c5 from '../../data/verified/nirf-2025-cohort-5.json';
import { isOfficialFeeEvidenceUrl, programmeFeeDatasetSchema, type ProgrammeFeeSchedule } from './programme-fee-evidence';

const catalogue = [...c1.institutions,...c2.institutions,...c3.institutions,...c4.institutions,...c5.institutions];
const programmes = [...p1.institutions,...p2.institutions,...p3.institutions];
const key = (r: {sourceId:string;programmeName:string;academicCycle:string;campus?:string}) =>
    JSON.stringify([r.sourceId,r.programmeName,r.academicCycle,r.campus??'']);
const prior = new Set([...first.rows,...second.rows].map(key));
const exactKeys = new Set(reviewed.rows.map(key));
type Identity = { website: string; rankingSource: string; admissionsUrl: string };
function identity(row: ProgrammeFeeSchedule): Identity | null {
    const matches = catalogue.filter(i=>i.sourceId===row.sourceId && i.name===row.institutionName && i.city===row.city && i.state===row.state && i.rankingYear===2025);
    const matchesProgramme = programmes.filter(i=>i.sourceId===row.sourceId && i.name===row.institutionName && i.city===row.city && i.state===row.state);
    if(matches.length!==1||matchesProgramme.length!==1||matches[0]!.website!==matchesProgramme[0]!.officialWebsite) return null;
    const p=matchesProgramme[0]!.programmes.filter(x=>x.programmeName===row.programmeName && x.programmeSourceUrl===row.programmeSourceUrl);
    if(p.length!==1)return null;
    return {website:matches[0]!.website,rankingSource:matches[0]!.rankingSource,admissionsUrl:p[0]!.admissionsUrl};
}

/** Third cohort is an exact reviewed snapshot, not an arbitrary admin upload. */
export function validateFeeCohort3(input: unknown): ProgrammeFeeSchedule[] {
    const data=programmeFeeDatasetSchema.parse(input);
    const expected=programmeFeeDatasetSchema.parse(reviewed);
    if(JSON.stringify(data)!==JSON.stringify(expected)||data.retrievedOn!=='2026-12-26'||data.rows.length!==12||data.rows.flatMap(r=>r.fees).length!==41)
        throw new Error('Official reviewed fee snapshot differs');
    const seen=new Set<string>();
    for(const row of data.rows) {
        const k=key(row);
        if(seen.has(k)||prior.has(k)||!exactKeys.has(k)||!identity(row)||row.retrievedOn!==data.retrievedOn
            ||!isOfficialFeeEvidenceUrl(row.sourceUrl,row.sourceId)||!isOfficialFeeEvidenceUrl(row.programmeSourceUrl,row.sourceId))
            throw new Error('Unapproved or duplicate programme fee identity: '+row.sourceId);
        seen.add(k);
        const facts=new Set<string>();
        for(const fact of row.fees) {
            const f=JSON.stringify([fact.feeType,fact.currency,fact.basis,fact.applicableCategory,fact.appliesToYears??[],fact.appliesToCourseYears??[]]);
            if(facts.has(f)||fact.basis==='programme_total'||fact.basis==='academic_year_total_as_published')
                throw new Error('Duplicate or unsupported fee total');
            facts.add(f);
        }
    }
    return data.rows;
}
export function loadFeeCohort3(): ProgrammeFeeSchedule[] {
    try { return validateFeeCohort3(reviewed); } catch { return []; }
}
export function isFeeCohort3Row(row:ProgrammeFeeSchedule): boolean { return exactKeys.has(key(row)); }

function sameWebsite(a:string|null|undefined,b:string): boolean {
    try {
        if(!a)return false;
        const x=new URL(a),y=new URL(b);
        return [x,y].every(u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash)
            && x.hostname.replace(/^www\./,'')===y.hostname.replace(/^www\./,'')
            && x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search;
    } catch { return false; }
}
type Profile = {name:string;slug:string;cityName?:string;stateName?:string;ownership?:string|null;status?:string;isDeleted?:boolean;contact?:{website?:string|null};dataSourceNote?:string};
type Relation = {courseName:string;collegeSlug?:string;collegeName?:string;status?:string;provenance?:{sourceId?:string;programmeSourceUrl?:string;admissionsUrl?:string}};
/** Stored fee evidence can cover a newer independently recorded cycle, but
 * the institution identifier must still resolve to exactly the reviewed
 * college/city/state/website and source marker. Do not rely on a domain suffix
 * or a copied relation's stored ID to establish campus identity. */
export function matchesReviewedFeeInstitution(college:Profile,row:ProgrammeFeeSchedule):boolean {
    const matches=catalogue.filter(i=>i.sourceId===row.sourceId && i.name===row.institutionName
        && i.city===row.city && i.state===row.state && i.rankingYear===2025);
    const reviewedWebsite=matches[0]?.website;
    if(row.sourceId==='IR-D-C-45654'){
        return matches.length===1&&college.status==='published'&&college.isDeleted===false&&
            matchesReviewedInstitutionIdentity(college,matches[0]!,rankedSourceMarker(row.sourceId,matches[0]!.rankingSource));
    }
    const matchingWebsite=Boolean(reviewedWebsite&&(sameWebsite(college.contact?.website,reviewedWebsite)||[mapping2.websiteMigrationReview,mapping3.websiteMigrationReview].some(review=>review.sourceId===row.sourceId&&review.existingImportedWebsite===reviewedWebsite&&sameWebsite(college.contact?.website,review.currentOfficialWebsite))));
    if(matches.length!==1||college.name!==row.institutionName||college.cityName!==row.city||college.stateName!==row.state
        ||(college.status!==undefined&&college.status!=='published')||college.isDeleted===true
        ||!matchingWebsite||typeof college.dataSourceNote!=='string')return false;
    const rankingSource=matches[0]!.rankingSource;
    return hasReviewedSourceMarker(college.dataSourceNote,row.sourceId,rankedSourceMarker(row.sourceId,rankingSource));
}
export function matchesFeeCohort3Profile(college:Profile,relation:Relation,row: ProgrammeFeeSchedule): boolean {
    const id=identity(row);
    if(!id||relation.status!=='active'||relation.collegeSlug!==college.slug||relation.collegeName!==college.name
        ||relation.courseName!==row.programmeName||relation.provenance?.sourceId!==row.sourceId
        ||relation.provenance.programmeSourceUrl!==row.programmeSourceUrl||relation.provenance.admissionsUrl!==id.admissionsUrl) return false;
    if(row.sourceId==='IR-D-C-45654')return matchesReviewedFeeInstitution(college,row);
    if(college.name!==row.institutionName||college.cityName!==row.city||college.stateName!==row.state
        ||(college.status!==undefined&&college.status!=='published')||college.isDeleted===true
        ||!sameWebsite(college.contact?.website,id.website)||typeof college.dataSourceNote!=='string')return false;
    return hasReviewedSourceMarker(college.dataSourceNote,row.sourceId,rankedSourceMarker(row.sourceId,id.rankingSource));
}
