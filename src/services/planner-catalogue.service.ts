import 'server-only';
import { CollegeCourse } from '@/db/models/college.model';
import { Course } from '@/db/models/course.model';
import { aggregateLean } from '@/db/repositories/base.repository';
import { getCollegesBySlugs } from '@/db/repositories/college.repository';
import { isPlanDate } from '@/lib/admission-planner';
import { comparisonSourceStatus } from '@/lib/college-comparison';
import {
    normalizePlannerCatalogueSlugs, PLANNER_PROGRAMME_LIMIT, validCatalogueLabel,
    type PlannerCatalogueResponse,
} from '@/lib/planner-catalogue';

interface ProgrammeCandidate {
    courseName?: string;
    sourceId?: string;
    programmeSourceUrl?: string;
    admissionsUrl?: string;
    retrievedOn?: string;
}

interface ProgrammeGroup {
    _id: unknown;
    programmes: ProgrammeCandidate[];
}

function isRecordedSource(value?: string): boolean {
    if (!value || /example\.(?:com|org|net)|\.example(?:[/:?#]|$)|placeholder|demonstration/i.test(value)) return false;
    try {
        const url = new URL(value);
        return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password;
    } catch {
        return false;
    }
}

function hasProgrammeEvidence(candidate: ProgrammeCandidate): boolean {
    return validCatalogueLabel(candidate.courseName)
        && typeof candidate.sourceId === 'string' && candidate.sourceId.trim().length > 0
        && !/demo|synthetic|placeholder/i.test(candidate.sourceId)
        && isRecordedSource(candidate.programmeSourceUrl)
        && isRecordedSource(candidate.admissionsUrl)
        && typeof candidate.retrievedOn === 'string' && isPlanDate(candidate.retrievedOn);
}

/**
 * Only public institution identity and source-linked active programme titles
 * tied to a currently published canonical course. No fee, eligibility, seat,
 * open/closed, official deadline, application probability, or account data.
 */
export async function loadPlannerCatalogue(rawSlugs: unknown): Promise<PlannerCatalogueResponse> {
    const slugs = normalizePlannerCatalogueSlugs(rawSlugs);
    if (slugs.length === 0) return { colleges: [], missingCount: 0 };
    const rows = await getCollegesBySlugs(slugs, {
        name: 1, slug: 1, cityName: 1, stateName: 1, isVerified: 1, dataSourceNote: 1,
    });
    const eligible = slugs.flatMap((slug) => {
        const record = rows.find((college) => college.slug === slug);
        return record && validCatalogueLabel(record.name)
            && comparisonSourceStatus(record.isVerified, record.dataSourceNote) !== 'demonstration'
            ? [record] : [];
    });
    if (eligible.length === 0) return { colleges: [], missingCount: slugs.length };

    const groups = await aggregateLean<ProgrammeGroup>(CollegeCourse, [
        { $match: { college: { $in: eligible.map((college) => college._id) }, status: 'active', 'provenance.sourceId': { $type: 'string' } } },
        { $lookup: { from: Course.collection.name, localField: 'course', foreignField: '_id', as: 'canonical',
            pipeline: [{ $match: { status: 'published', isDeleted: { $ne: true } } }, { $project: { _id: 1 } }, { $limit: 1 }] } },
        { $match: { 'canonical.0': { $exists: true } } },
        { $sort: { courseName: 1, _id: 1 } },
        {
            $group: {
                _id: '$college',
                programmes: { $push: {
                    courseName: '$courseName',
                    sourceId: '$provenance.sourceId',
                    programmeSourceUrl: '$provenance.programmeSourceUrl',
                    admissionsUrl: '$provenance.admissionsUrl',
                    retrievedOn: '$provenance.retrievedOn',
                } },
            },
        },
        { $project: { programmes: { $slice: ['$programmes', PLANNER_PROGRAMME_LIMIT * 2] } } },
    ]);

    return {
        colleges: eligible.map((college) => {
            const candidates = groups.find((group) => String(group._id) === String(college._id))?.programmes ?? [];
            const seen = new Set<string>();
            const programmes: string[] = [];
            for (const candidate of candidates) {
                if (!hasProgrammeEvidence(candidate) || !candidate.courseName) continue;
                const label = candidate.courseName.trim();
                const key = label.toLowerCase().replace(/\s+/g, ' ');
                if (seen.has(key)) continue;
                seen.add(key);
                programmes.push(label);
                if (programmes.length === PLANNER_PROGRAMME_LIMIT) break;
            }
            return {
                slug: college.slug,
                name: college.name.trim(),
                location: [college.cityName, college.stateName].filter(Boolean).join(', ').slice(0, 300),
                programmes,
            };
        }),
        missingCount: slugs.length - eligible.length,
    };
}
