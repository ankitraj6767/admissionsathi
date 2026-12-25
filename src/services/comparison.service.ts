import 'server-only';
import type { CollegeDoc } from '@/db/models/college.model';
import {
    countActiveCollegeCourses,
    getCollegesBySlugs,
    incrementCollegeCompareCounts,
} from '@/db/repositories/college.repository';
import {
    findComparisonByShareId,
    incrementComparisonViews,
    upsertComparison,
} from '@/db/repositories/system.repository';
import { toPlain } from '@/db/repositories/base.repository';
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

/** Persists a comparison so it can be shared with a short URL. */
export async function saveComparison(input: {
    slugs: string[];
    userId?: string;
    anonymousId?: string;
    title?: string;
}): Promise<string> {
    const slugs = normalizeComparisonSlugs(input.slugs);
    const colleges = await getCollegesBySlugs(slugs);
    const ordered = slugs.map((slug) => colleges.find((c) => c.slug === slug)).filter((c): c is CollegeDoc => Boolean(c));
    // Validate the actual public entities server-side rather than accepting arbitrary slugs.
    if (ordered.length !== slugs.length || ordered.length < 2) throw new Error('Select at least two published colleges to share a comparison.');
    const shareId = Math.random().toString(36).slice(2, 10);

    await upsertComparison({
        shareId,
        user: input.userId,
        anonymousId: input.anonymousId,
        colleges: ordered.map((college) => college._id),
        collegeSlugs: slugs,
        title: input.title,
    });

    await incrementCollegeCompareCounts(slugs);

    return shareId;
}

/** Reads a shared comparison and counts the view (the returned count includes it). */
export async function getComparisonByShareId(shareId: string) {
    if (!/^[a-zA-Z0-9_-]{1,32}$/.test(shareId)) return null;
    await incrementComparisonViews(shareId);
    const comparison = await findComparisonByShareId(shareId);
    return comparison ? toPlain(comparison) : null;
}
