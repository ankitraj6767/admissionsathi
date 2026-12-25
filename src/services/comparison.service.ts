import 'server-only';
import type { CollegeDoc } from '@/db/models/college.model';
import {
    countActiveCollegeCourses,
    getCollegesBySlugs,
    incrementCollegeCompareCounts,
} from '@/db/repositories/college.repository';
import {
    createComparisonShare,
    readPublicComparisonShare,
    revokePublicComparisonShare,
} from '@/db/repositories/system.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { lookupComparisonShare, mintComparisonShare, publicComparisonShareSlugs, validComparisonShareSelection } from '@/lib/comparison-share-access';
import { rateLimit } from '@/lib/rate-limit';
import { logger } from '@/lib/logger';
import {
    comparisonSourceStatus,
    normalizeComparisonSlugs,
    rankingScope,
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
}

const text = readableComparisonText;
const number = reportedComparisonNumber;

function sourceLabel(status: ComparisonSourceStatus): string {
    if (status === 'demonstration') return 'Demonstration record — institutional figures hidden';
    if (status === 'source-recorded') return 'Source recorded by Admission Sathi';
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
    return isDemonstration(college) ? null : reportedYear(value);
}

function rank(college: CollegeDoc, value?: number): number | null {
    return typeof value === 'number' && Number.isInteger(value) && value > 0 ? realNumber(college, value) : null;
}

function annualFee(college: CollegeDoc, value?: number): number | null {
    // Legacy records use the default INR currency. Don't relabel explicit foreign currency as rupees.
    return college.feeRange?.currency && college.feeRange.currency !== 'INR' ? null : realNumber(college, value);
}

/** Builds the full comparison matrix for up to four published colleges. */
export async function buildComparison(slugs: string[]): Promise<ComparisonPayload> {
    const limited = normalizeComparisonSlugs(slugs);
    if (limited.length === 0) return { colleges: [], rows: [] };
    const colleges = await getCollegesBySlugs(limited);

    // Preserve URL order, with no duplicate columns and no unavailable institutions.
    const ordered = limited
        .map((slug) => colleges.find((c) => c.slug === slug))
        .filter((c): c is CollegeDoc => Boolean(c));

    if (ordered.length === 0) return { colleges: [], rows: [] };

    const courseCounts = await Promise.all(
        ordered.map((college) => countActiveCollegeCourses(college._id)),
    );
    const statuses = ordered.map((college) => comparisonSourceStatus(college.isVerified, college.dataSourceNote));
    const rows: ComparisonRow[] = [
        { group: 'Data coverage', label: 'Source status', values: statuses.map(sourceLabel) },
        { group: 'Data coverage', label: 'Source note', values: ordered.map((c) => text(c.dataSourceNote)) },
        {
            group: 'Basics',
            label: 'Location',
            values: ordered.map((c) => text([c.cityName, c.stateName].filter(Boolean).join(', '))),
        },
        { group: 'Basics', label: 'Ownership', values: ordered.map((c) => realText(c, c.ownership)) },
        { group: 'Basics', label: 'Established', values: ordered.map((c) => realYear(c, c.establishedYear)) },
        { group: 'Basics', label: 'Affiliation', values: ordered.map((c) => realText(c, c.affiliatedTo)) },
        { group: 'Basics', label: 'Approvals', values: ordered.map((c) => realText(c, c.approvals?.join(', '))) },
        { group: 'Basics', label: 'Accreditation', values: ordered.map((c) => realText(c, c.accreditation?.join(', '))) },
        {
            group: 'Ranking & rating',
            label: 'NIRF overall rank',
            values: ordered.map((c) => rank(c, c.ranking?.nirfOverall)),
            higherIsBetter: false,
            comparisonKeys: ordered.map((c, index) => rankingScope(statuses[index], c.ranking?.year, 'Overall')),
        },
        {
            group: 'Ranking & rating',
            label: 'NIRF category rank',
            values: ordered.map((c) => rank(c, c.ranking?.nirfCategory)),
            higherIsBetter: false,
            comparisonKeys: ordered.map((c, index) => rankingScope(statuses[index], c.ranking?.year, c.ranking?.nirfCategoryName)),
        },
        { group: 'Ranking & rating', label: 'NIRF category', values: ordered.map((c) => realText(c, c.ranking?.nirfCategoryName)) },
        { group: 'Ranking & rating', label: 'Ranking year', values: ordered.map((c) => realYear(c, c.ranking?.year)) },
        {
            group: 'Ranking & rating',
            label: 'Student rating',
            values: ordered.map((c) => isDemonstration(c) ? null : reportedStudentRating(c.rating?.overall, c.rating?.count)),
        },
        { group: 'Ranking & rating', label: 'Reviews recorded', values: ordered.map((c) => realNumber(c, c.rating?.count)) },
        { group: 'Fees', label: 'Listed annual fee (from)', values: ordered.map((c) => annualFee(c, c.feeRange?.min)) },
        { group: 'Fees', label: 'Listed annual fee (up to)', values: ordered.map((c) => annualFee(c, c.feeRange?.max)) },
        { group: 'Fees', label: 'Hostel fee (from)', values: ordered.map((c) => realNumber(c, c.hostelFeeRange?.min)) },
        { group: 'Placements', label: 'Highest package', values: ordered.map((c) => realNumber(c, c.placement?.highestPackage)) },
        { group: 'Placements', label: 'Average package', values: ordered.map((c) => realNumber(c, c.placement?.averagePackage)) },
        { group: 'Placements', label: 'Median package', values: ordered.map((c) => realNumber(c, c.placement?.medianPackage)) },
        {
            group: 'Placements',
            label: 'Placement rate (%)',
            values: ordered.map((c) => typeof c.placement?.placementPercentage === 'number' && c.placement.placementPercentage <= 100
                ? realNumber(c, c.placement.placementPercentage) : null),
        },
        { group: 'Placements', label: 'Placement reporting year', values: ordered.map((c) => realYear(c, c.placement?.year)) },
        { group: 'Placements', label: 'Top recruiters', values: ordered.map((c) => realText(c, c.placement?.topRecruiters?.slice(0, 4).join(', '))) },
        { group: 'Academics', label: 'Programmes listed', values: ordered.map((c, index) => realNumber(c, courseCounts[index])) },
        { group: 'Academics', label: 'Faculty–student ratio', values: ordered.map((c) => realText(c, c.facultyStudentRatio)) },
        { group: 'Academics', label: 'Total students', values: ordered.map((c) => realNumber(c, c.totalStudents)) },
        { group: 'Campus', label: 'Campus size (acres)', values: ordered.map((c) => realNumber(c, c.campusSizeAcres)) },
        {
            group: 'Campus',
            label: 'Hostel',
            // false is the schema default and does not distinguish "not reported" from an explicit no.
            values: ordered.map((c) => c.hostelAvailable && !isDemonstration(c) ? 'Available' : null),
        },
        { group: 'Campus', label: 'Facilities', values: ordered.map((c) => realText(c, c.facilities?.slice(0, 5).join(', '))) },
    ];

    return {
        colleges: ordered.map((college, index) => ({
            id: String(college._id),
            name: college.name,
            shortName: college.shortName,
            slug: college.slug,
            logoUrl: college.logo?.url,
            location: [college.cityName, college.stateName].filter(Boolean).join(', '),
            sourceStatus: statuses[index],
        })),
        rows: toPlain(rows),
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
