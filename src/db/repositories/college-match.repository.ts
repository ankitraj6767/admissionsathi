import 'server-only';
import { Types, type PipelineStage } from 'mongoose';
import { College } from '@/db/models/college.model';
import { CourseCategory } from '@/db/models/course.model';
import { City, State } from '@/db/models/geo.model';
import { activeCityParentStages } from './public-geo-pipeline';
import { PUBLIC_COLLEGE_FILTER } from '@/config/demo-catalog';
import {
    ANNUAL_FEE_VERIFICATION, FEE_SOURCE_REJECTION, MATCH_MAX_PAGE, MATCH_PAGE_SIZE,
    type FeeEvidence, type MatchOption,
} from '@/lib/college-match';
import { aggregateLean } from './base.repository';

interface ReferenceOption extends MatchOption {
    id: string;
}

interface CityReference extends ReferenceOption {
    stateId: string;
}

export interface MatchCatalogueReferences {
    disciplines: ReferenceOption[];
    states: ReferenceOption[];
    cities: CityReference[];
    ownership: string[];
}

const MATCH_PUBLIC_FILTER = {
    ...PUBLIC_COLLEGE_FILTER,
    isDeleted: { $ne: true },
    // Public catalogue guards suppress exact seeded identities; a separate
    // demonstration-marker guard prevents an explicitly illustrative record
    // from receiving a personalised recommendation here.
    dataSourceNote: { $not: /demonstration data|demo data|illustrative samples?|synthetic data/i },
};

/** Derive choices from actual public associations, not stale denormalised
 * city/category counts or hardcoded synthetic seed examples. */
export async function loadMatchCatalogueReferences(): Promise<MatchCatalogueReferences> {
    interface RawReferences extends Omit<MatchCatalogueReferences, 'ownership'> {
        ownership: { value: string }[];
    }

    const rows = await aggregateLean<RawReferences>(College, [
        { $match: MATCH_PUBLIC_FILTER },
        {
            $facet: {
                disciplines: [
                    { $unwind: '$categories' },
                    { $group: { _id: '$categories' } },
                    { $match: { $expr: { $eq: [{ $type: '$_id' }, 'objectId'] } } },
                    { $lookup: { from: CourseCategory.collection.name, localField: '_id', foreignField: '_id', as: 'ref', pipeline: [
                        { $match: { status: 'active', isDeleted: { $ne: true }, $expr: { $eq: ['$status', 'active'] } } },
                        { $project: { _id: 1, name: 1, slug: 1 } },
                    ] } },
                    { $unwind: '$ref' },
                    { $project: { _id: 0, id: { $toString: '$ref._id' }, value: '$ref.slug', label: '$ref.name' } },
                    { $sort: { label: 1 } },
                    { $limit: 100 },
                ],
                states: [
                    { $group: { _id: '$state' } },
                    { $match: { $expr: { $eq: [{ $type: '$_id' }, 'objectId'] } } },
                    { $lookup: { from: State.collection.name, localField: '_id', foreignField: '_id', as: 'ref', pipeline: [
                        { $match: { status: 'active', isDeleted: { $ne: true }, $expr: { $eq: ['$status', 'active'] } } },
                        { $project: { _id: 1, name: 1, slug: 1 } },
                    ] } },
                    { $unwind: '$ref' },
                    { $project: { _id: 0, id: { $toString: '$ref._id' }, value: '$ref.slug', label: '$ref.name' } },
                    { $sort: { label: 1 } },
                    { $limit: 100 },
                ],
                cities: [
                    { $group: { _id: '$city' } },
                    { $match: { $expr: { $eq: [{ $type: '$_id' }, 'objectId'] } } },
                    { $lookup: { from: City.collection.name, localField: '_id', foreignField: '_id', as: 'ref', pipeline: [
                        { $match: { status: 'active', isDeleted: { $ne: true }, $expr: { $eq: ['$status', 'active'] } } },
                        ...activeCityParentStages(),
                        { $project: { _id: 1, name: 1, slug: 1, state: 1 } },
                    ] } },
                    { $unwind: '$ref' },
                    { $project: { _id: 0, id: { $toString: '$ref._id' }, value: '$ref.slug', label: '$ref.name', stateId: { $toString: '$ref.state' } } },
                    { $sort: { label: 1 } },
                    { $limit: 500 },
                ],
                ownership: [
                    { $match: { ownership: { $type: 'string', $ne: '' } } },
                    { $group: { _id: '$ownership' } },
                    { $project: { _id: 0, value: '$_id' } },
                    { $sort: { value: 1 } },
                    { $limit: 50 },
                ],
            },
        },
    ]);
    const result = rows[0];
    return {
        disciplines: result?.disciplines ?? [],
        states: result?.states ?? [],
        cities: result?.cities ?? [],
        ownership: (result?.ownership ?? []).map((entry) => entry.value),
    };
}

export interface MatchRepositoryFilters {
    disciplineId?: string;
    stateId?: string;
    cityId?: string;
    ownership?: string;
    annualBudget: number | null;
}

export interface RawMatchCollege extends FeeEvidence {
    name: string;
    slug: string;
    cityName: string;
    stateName: string;
    ownership: string;
}

interface MatchPage {
    items: RawMatchCollege[];
    total: number;
}

/** Mongo uses the exact same verification predicates as the pure presentation
 * helper. Complete recorded INR ranges only; incomplete/unverified ranges stay
 * visible in the unknown group, rather than being filtered out or scored zero.
 */
function budgetSortStages(target: number): PipelineStage[] {
    const note = { $cond: [{ $eq: [{ $type: '$dataSourceNote' }, 'string'] }, '$dataSourceNote', ''] };
    return [
        {
            $set: {
                _matchFeeVerified: {
                    $and: [
                        { $eq: ['$isVerified', true] },
                        { $eq: ['$feeRange.currency', 'INR'] },
                        { $regexMatch: { input: note, regex: ANNUAL_FEE_VERIFICATION } },
                        { $not: [{ $regexMatch: { input: note, regex: FEE_SOURCE_REJECTION } }] },
                        { $in: [{ $type: '$feeRange.min' }, ['int', 'long', 'double']] },
                        { $in: [{ $type: '$feeRange.max' }, ['int', 'long', 'double']] },
                        { $gte: ['$feeRange.min', 0] },
                        { $gte: ['$feeRange.max', '$feeRange.min'] },
                        { $lte: ['$feeRange.max', Number.MAX_SAFE_INTEGER] },
                    ],
                },
            },
        },
        {
            $set: {
                _matchBudgetOrder: {
                    $switch: {
                        branches: [
                            { case: { $and: ['$_matchFeeVerified', { $lte: ['$feeRange.max', target] }] }, then: 0 },
                            { case: { $and: ['$_matchFeeVerified', { $lte: ['$feeRange.min', target] }] }, then: 1 },
                            { case: '$_matchFeeVerified', then: 3 },
                        ],
                        default: 2,
                    },
                },
            },
        },
        { $sort: { _matchBudgetOrder: 1, name: 1, _id: 1 } },
    ];
}

export async function listMatchedColleges(filters: MatchRepositoryFilters, page: number): Promise<MatchPage> {
    const toObjectId = (id: string) => new Types.ObjectId(id);
    const filter = {
        ...MATCH_PUBLIC_FILTER,
        ...(filters.disciplineId ? { categories: toObjectId(filters.disciplineId) } : {}),
        ...(filters.stateId ? { state: toObjectId(filters.stateId) } : {}),
        ...(filters.cityId ? { city: toObjectId(filters.cityId) } : {}),
        ...(filters.ownership ? { ownership: filters.ownership } : {}),
    };
    const normalizedPage = Number.isFinite(page) ? Math.min(MATCH_MAX_PAGE, Math.max(1, Math.floor(page))) : 1;
    const rows = await aggregateLean<{ items: RawMatchCollege[]; count: { total: number }[] }>(College, [
        { $match: filter },
        ...(filters.annualBudget === null ? [{ $sort: { name: 1, _id: 1 } } as PipelineStage.Sort] : budgetSortStages(filters.annualBudget)),
        {
            $facet: {
                items: [
                    { $skip: (normalizedPage - 1) * MATCH_PAGE_SIZE },
                    { $limit: MATCH_PAGE_SIZE },
                    {
                        $project: {
                            _id: 0, name: 1, slug: 1, cityName: 1, stateName: 1,
                            ownership: 1, isVerified: 1, dataSourceNote: 1, feeRange: 1,
                        },
                    },
                ],
                count: [{ $count: 'total' }],
            },
        },
    ]);
    return { items: rows[0]?.items ?? [], total: rows[0]?.count[0]?.total ?? 0 };
}
