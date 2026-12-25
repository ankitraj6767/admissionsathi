import 'server-only';
import type { CollegeDoc } from '@/db/models/college.model';
import {
    countComparisonProgrammes,
    listComparisonRankEvidence,
    getCollegesBySlugs,
    incrementCollegeCompareCounts,
} from '@/db/repositories/college.repository';
import {
    createComparisonShare,
    readPublicComparisonShare,
    revokePublicComparisonShare,
} from '@/db/repositories/system.repository';
import { aggregateComparisonReviewRatings } from '@/db/repositories/content.repository';
import { withHealthyReads, UncacheableRead } from '@/lib/db-read-context';
import { exactComparisonRanking, type RankedComparisonScope } from '@/lib/comparison-rank-evidence';
import { getNirfPlacementFallback, hasPublishedPlacementData } from '@/lib/nirf-placement-evidence';
import { collegeProfileImage } from '@/lib/media/college-gallery-source';
import { toPlain } from '@/db/repositories/base.repository';
import { lookupComparisonShare, mintComparisonShare, publicComparisonShareSlugs, validComparisonShareSelection } from '@/lib/comparison-share-access';
import { rateLimit } from '@/lib/rate-limit';
import { logger } from '@/lib/logger';
import {
    comparisonSourceStatus,
    normalizeComparisonSlugs,
    readableComparisonText,
    reportedComparisonNumber,
    reportedStudentRating,
    reportedYear,
    type ComparisonRow,
    type ComparisonSourceStatus,
} from '@/lib/college-comparison';

export { formatComparisonValue } from '@/lib/college-comparison';
export type { ComparisonRow } from '@/lib/college-comparison';

export interface ComparisonPayload {
    colleges: {
        id: string;
        name: string;
        shortName?: string;
        slug: string;
        logoUrl?: string;
        location: string;
        sourceStatus: ComparisonSourceStatus;
    }[];
    rows: ComparisonRow[];
    shareUrl?: string;
    availability?: 'available' | 'partial' | 'unavailable';
    catalogueAvailable?: boolean;
}

const text = readableComparisonText;
const number = reportedComparisonNumber;

function sourceLabel(status: ComparisonSourceStatus): string {
    if (status === 'demonstration') return 'Demonstration record — institutional figures hidden';
    if (status === 'source-recorded') return 'Profile source recorded; metrics need separate evidence';
    return 'Source not confirmed';
}

function isDemonstration(college: CollegeDoc): boolean {
    return comparisonSourceStatus(college.isVerified, college.dataSourceNote) === 'demonstration';
}

function realNumber(college: CollegeDoc, value?: number): number | null {
    return isDemonstration(college) ? null : number(value);
}

function realText(college: CollegeDoc, value?: string): string | null {
    return isDemonstration(college) ? null : text(value);
}

function realYear(college: CollegeDoc, value?: number): number | null {
    const year=reportedYear(value);
    return isDemonstration(college)||year===null||year>new Date().getUTCFullYear()?null:year;
}

function rank(college: CollegeDoc, value?: number): number | null {
    return typeof value === 'number' && Number.isInteger(value) && value > 0 ? realNumber(college, value) : null;
}

function feeCurrency(college: CollegeDoc): string | null {
    if(number(college.feeRange?.min)===null&&number(college.feeRange?.max)===null)return null;
    return !isDemonstration(college)&&typeof college.feeRange?.currency==='string'&&/^[A-Z]{3}$/.test(college.feeRange.currency) ? college.feeRange.currency : null;
}
function hasFeeConflict(college:CollegeDoc):boolean {
    const low=number(college.feeRange?.min),high=number(college.feeRange?.max);
    return low!==null&&high!==null&&low>high;
}
function annualFee(college: CollegeDoc, value?: number): number | null {
    // Do not convert explicit foreign currency or infer INR for missing currency.
    return feeCurrency(college)!=='INR'||hasFeeConflict(college) ? null : realNumber(college,value);
}
function feeContext(college:CollegeDoc):string|null {
    if(isDemonstration(college)||number(college.feeRange?.min)===null&&number(college.feeRange?.max)===null)return null;
    const currency=feeCurrency(college);
    if(!currency)return 'Currency not recorded; amounts withheld';
    if(currency!=='INR')return 'Non-INR amount withheld from INR comparison';
    if(hasFeeConflict(college))return 'Conflicting recorded fee bounds; see fee schedules';
    return 'Listed annual catalogue amounts; confirm programme fee schedule';
}
async function comparisonRead<T>(load:()=>Promise<T>):Promise<{value:T;available:boolean}> {
    try{return {value:await withHealthyReads(load),available:true};}
    catch(error){if(!(error instanceof UncacheableRead))throw error;return {value:error.getFallback() as T,available:false};}
}
function rankScopeRequest(college:CollegeDoc,category:string|undefined,value:number|undefined):RankedComparisonScope|null {
    const year=realYear(college,college.ranking?.year),categoryName=realText(college,category),rankValue=rank(college,value);
    return year===null||!categoryName||rankValue===null?null:{collegeId:String(college._id),collegeName:college.name,year,categoryName,rank:rankValue};
}

/** Builds the recorded comparison for up to four published institutions, with
 * independent bounded read-health and no raw free-form source notes in payload. */
export async function buildComparison(slugs: string[]): Promise<ComparisonPayload> {
    const limited=normalizeComparisonSlugs(slugs);
    if(!limited.length)return {colleges:[],rows:[],availability:'available',catalogueAvailable:true};
    const catalogue=await comparisonRead(()=>getCollegesBySlugs(limited,{
        name:1,shortName:1,slug:1,logo:1,cityName:1,stateName:1,isVerified:1,dataSourceNote:1,status:1,isDeleted:1,
        'contact.website':1,ownership:1,establishedYear:1,affiliatedTo:1,approvals:1,accreditation:1,ranking:1,feeRange:1,hostelFeeRange:1,
        placement:1,facultyStudentRatio:1,totalStudents:1,campusSizeAcres:1,hostelAvailable:1,facilities:1,
    }));
    const ordered=limited.map(slug=>catalogue.value.find(c=>c.slug===slug)).filter((c):c is CollegeDoc=>Boolean(c));
    if(!ordered.length)return {colleges:[],rows:[],availability:catalogue.available?'available':'unavailable',catalogueAvailable:catalogue.available};

    const ids=ordered.map(c=>String(c._id));
    const overallRequests=ordered.map(c=>rankScopeRequest(c,'Overall',c.ranking?.nirfOverall));
    const categoryRequests=ordered.map(c=>rankScopeRequest(c,c.ranking?.nirfCategoryName,c.ranking?.nirfCategory));
    const requests=[...overallRequests,...categoryRequests].filter((request):request is RankedComparisonScope=>Boolean(request));
    const [counts,reviews,rankings]=await Promise.all([
        comparisonRead(()=>countComparisonProgrammes(ids)),
        comparisonRead(()=>aggregateComparisonReviewRatings(ids)),
        comparisonRead(()=>listComparisonRankEvidence(requests)),
    ]);
    // A saturated bounded ranking result may conceal duplicate/conflicting rows.
    const rankRows=rankings.available&&rankings.value.length<33?rankings.value:[];
    const sourceRows=(requests:(RankedComparisonScope|null)[])=>requests.map(request=>request?exactComparisonRanking(request,rankRows):null);
    const overallSources=sourceRows(overallRequests),categorySources=sourceRows(categoryRequests);
    const reviewMap=new Map(reviews.value.map(row=>[String(row._id),row]));
    const countMap=new Map(counts.value.map(row=>[String(row._id),row.count]));
    const statuses=ordered.map(college=>comparisonSourceStatus(college.isVerified,college.dataSourceNote));
    const rows:ComparisonRow[]=[
        {group:'Data coverage',label:'Source status',values:statuses.map(sourceLabel)},
        {group:'Data coverage',label:'Fee scalar context',values:ordered.map(feeContext)},
        {group:'Data coverage',label:'Placement evidence scope',values:ordered.map(c=>{
            if(isDemonstration(c))return null;
            if(hasPublishedPlacementData(c.placement))return 'Catalogue placement fields; cohort not stated';
            const evidence=getNirfPlacementFallback(c);
            return evidence ? ('submissionInstituteId' in evidence ? 'Historical institution-issued NIRF submission; see placements tab' : 'Historical NIRF cohort evidence in placements tab') : null;
        })},
        {group:'Basics',label:'Location',values:ordered.map(c=>text([c.cityName,c.stateName].filter(Boolean).join(', ')))},
        {group:'Basics',label:'Ownership',values:ordered.map(c=>realText(c,c.ownership))},
        {group:'Basics',label:'Established',values:ordered.map(c=>realYear(c,c.establishedYear))},
        {group:'Basics',label:'Affiliation',values:ordered.map(c=>realText(c,c.affiliatedTo))},
        {group:'Basics',label:'Approvals',values:ordered.map(c=>realText(c,c.approvals?.join(', ')))},
        {group:'Basics',label:'Accreditation',values:ordered.map(c=>realText(c,c.accreditation?.join(', ')))},
        {group:'Ranking & rating',label:'NIRF overall rank',values:ordered.map(c=>rank(c,c.ranking?.nirfOverall)),higherIsBetter:false,
            comparisonKeys:overallSources.map(source=>source?.key??null),sourceUrls:overallSources.map(source=>source?.url??null),
            description:'Only exact active NIRF edition/category source records support like-for-like rank highlighting.'},
        {group:'Ranking & rating',label:'NIRF category rank',values:ordered.map(c=>rank(c,c.ranking?.nirfCategory)),higherIsBetter:false,
            comparisonKeys:categorySources.map(source=>source?.key??null),sourceUrls:categorySources.map(source=>source?.url??null),
            description:'Different ranking categories or years are not interchangeable.'},
        {group:'Ranking & rating',label:'NIRF category',values:ordered.map(c=>realText(c,c.ranking?.nirfCategoryName))},
        {group:'Ranking & rating',label:'Ranking year',values:ordered.map(c=>realYear(c,c.ranking?.year))},
        {group:'Ranking & rating',label:'Student rating',values:ordered.map(c=>{
            if(isDemonstration(c)||!reviews.available)return null;
            const row=reviewMap.get(String(c._id));const rating=reportedStudentRating(row?.average,row?.count);
            return rating===null?null:Number(rating.toFixed(2));
        }),description:'Published moderated submissions only; student status is not independently verified.'},
        {group:'Ranking & rating',label:'Reviews recorded',values:ordered.map(c=>isDemonstration(c)||!reviews.available?null:reviewMap.get(String(c._id))?.count??0),
            description:'Count of approved non-demonstration reviews. A healthy zero means no published submissions.'},
        {group:'Fees',label:'Listed annual fee (from)',values:ordered.map(c=>annualFee(c,c.feeRange?.min)),description:'INR only; listed annual catalogue value, not an exact programme fee or total cost.'},
        {group:'Fees',label:'Listed annual fee (up to)',values:ordered.map(c=>annualFee(c,c.feeRange?.max)),description:'INR only; listed annual catalogue value, confirm programme and period.'},
        {group:'Fees',label:'Recorded fee currency',values:ordered.map(feeCurrency),description:'Non-INR or missing-currency amounts are not compared as INR.'},
        {group:'Fees',label:'Hostel fee (from)',values:ordered.map(c=>realNumber(c,c.hostelFeeRange?.min)),description:'Recorded INR figure; period, room type and availability not stated here.'},
        {group:'Placements',label:'Highest package',values:ordered.map(c=>realNumber(c,c.placement?.highestPackage)),description:'Catalogue figure, not necessarily the same reporting year, cohort or salary period.'},
        {group:'Placements',label:'Average package',values:ordered.map(c=>realNumber(c,c.placement?.averagePackage)),description:'Catalogue figure, not necessarily the same reporting year, cohort or salary period.'},
        {group:'Placements',label:'Median package',values:ordered.map(c=>realNumber(c,c.placement?.medianPackage)),description:'Catalogue figure. Historical source-specific cohorts, where available, are on the placements tab.'},
        {group:'Placements',label:'Placement rate (%)',values:ordered.map(c=>typeof c.placement?.placementPercentage==='number'&&c.placement.placementPercentage<=100?realNumber(c,c.placement.placementPercentage):null),description:'Recorded rate; denominator and cohort must be verified.'},
        {group:'Placements',label:'Placement reporting year',values:ordered.map(c=>realYear(c,c.placement?.year))},
        {group:'Placements',label:'Top recruiters',values:ordered.map(c=>realText(c,c.placement?.topRecruiters?.slice(0,4).join(', ')))},
        {group:'Academics',label:'Programmes listed',values:ordered.map(c=>isDemonstration(c)||!counts.available?null:countMap.get(String(c._id))??0),
            description:'Active catalogue programme relations, not every course offered. Zero is a catalogue gap; check official programme references.'},
        {group:'Academics',label:'Faculty–student ratio',values:ordered.map(c=>realText(c,c.facultyStudentRatio))},
        {group:'Academics',label:'Total students',values:ordered.map(c=>realNumber(c,c.totalStudents))},
        {group:'Campus',label:'Campus size (acres)',values:ordered.map(c=>realNumber(c,c.campusSizeAcres))},
        {group:'Campus',label:'Hostel',values:ordered.map(c=>c.hostelAvailable&&!isDemonstration(c)?'Recorded: yes':null),description:'Recorded facility flag, not confirmed room availability.'},
        {group:'Campus',label:'Facilities',values:ordered.map(c=>realText(c,c.facilities?.slice(0,5).join(', ')))},
    ];
    return {
        colleges:ordered.map((college,index)=>({id:college.slug,name:college.name,shortName:college.shortName,slug:college.slug,
            logoUrl:collegeProfileImage(college,'logo')??undefined,location:[college.cityName,college.stateName].filter(Boolean).join(', '),sourceStatus:statuses[index]})),
        rows:toPlain(rows),
        availability:catalogue.available&&counts.available&&reviews.available&&rankings.available?'available':'partial',
        catalogueAvailable:catalogue.available,
    };
}

export interface CreatedComparisonShare {
    shareId: string;
    expiresAt: string;
    /** Guest-only revocation capability. Never include in a public share URL. */
    revocationProof?: string;
}

/** Creates an expiring public comparison capability for selected published
 * catalogue slugs. The visible comparison toolbar continues to support direct
 * public slug URLs without storing personal information. */
export async function saveComparison(input: {
    slugs: string[];
    userId?: string;
    title?: string;
}): Promise<CreatedComparisonShare> {
    const slugs = validComparisonShareSelection(input.slugs);
    if (!slugs) throw new Error('Select at least two published colleges to share a comparison.');
    const colleges = await getCollegesBySlugs(slugs).catch(() => { throw new Error('Comparison share could not be created.'); });
    const ordered = slugs.map(slug => colleges.find(college => college.slug === slug)).filter((college): college is CollegeDoc => Boolean(college));
    if (ordered.length !== slugs.length) throw new Error('Select at least two published colleges to share a comparison.');

    for (let attempt = 0; attempt < 3; attempt++) {
        const share = mintComparisonShare(input.userId);
        try {
            await createComparisonShare({
                shareId: share.storedId,
                user: input.userId,
                colleges: ordered.map(college => college._id),
                collegeSlugs: slugs,
                // The optional account-owned title stays private; guest
                // tracking and free text are unnecessary for a public share.
                title: input.userId ? input.title : undefined,
                shareExpiresAt: share.expiresAt,
                guestRevocationHash: share.guestRevocationHash,
            });
        } catch (error) {
            if (error && typeof error === 'object' && 'code' in error && error.code === 11000) continue;
            throw new Error('Comparison share could not be created.');
        }
        try { await incrementCollegeCompareCounts(slugs); }
        catch { logger.warn('comparison.share_counter_failed'); }
        return { shareId: share.shareId, expiresAt: share.expiresAt.toISOString(), revocationProof: share.revocationProof };
    }
    throw new Error('Comparison share could not be created.');
}

/** Public bearer read: deliberately returns only a small exact slug
 * selection. Invalid/revoked/expired/rate-limited shares are unavailable. */
export async function getComparisonByShareId(shareId: string): Promise<{ collegeSlugs: string[]; unavailableCount?: number } | null> {
    const lookup = lookupComparisonShare(shareId);
    if (!lookup) return null;
    if (!(await rateLimit({ key: 'compare:share-read', limit: 45, windowSeconds: 60 })).success) return null;
    try {
        const row = await readPublicComparisonShare(lookup);
        const candidates = publicComparisonShareSlugs(row?.collegeSlugs);
        if (!candidates.length) return null;
        const published = await getCollegesBySlugs(candidates, { _id: 0, slug: 1 });
        const collegeSlugs = candidates.filter(slug => published.some(college => college.slug === slug));
        if (collegeSlugs.length === 0) return null;
        const unavailableCount = candidates.length - collegeSlugs.length;
        return { collegeSlugs, ...(unavailableCount ? { unavailableCount } : {}) };
    } catch {
        logger.warn('comparison.share_read_failed');
        return null;
    }
}

export async function revokeComparisonShare(input: { token: string; userId?: string; guestProof?: string }): Promise<boolean> {
    try {
        return await revokePublicComparisonShare(input);
    } catch {
        logger.warn('comparison.share_revoke_failed');
        return false;
    }
}
