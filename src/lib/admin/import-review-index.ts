import 'server-only';
import { expectedCollegeSlug, expectedImportId, type CollegeIdentity, type RankingIdentity, type ReviewedInstitution } from '@/lib/admin/import-review';

type Positions = Map<string, number[]>;
const add = (map: Positions, key: string, position: number) => {
    const values = map.get(key);
    if (values) values.push(position);
    else map.set(key, [position]);
};
const tuple = (...parts: (string | number)[]) => JSON.stringify(parts);
const validNirfId = (value: string) => /^IR-[A-Z]+-[A-Z]+-\d+$/.exec(value)?.[0] === value;

/** Index original array positions, never IDs or deduplicated objects. This
 * preserves duplicate/archived/deleted/malformed candidates, evidence order,
 * and the classifier's exact raw-ID comparison. No shared state or cache. */
function orderedUnion<T>(records: T[], ...positions: (readonly number[] | undefined)[]): T[] {
    const union = new Set<number>();
    for (const values of positions) for (const position of values ?? []) union.add(position);
    return [...union].sort((a,b)=>a-b).map(position=>records[position]);
}

/** Exact superset of the unchanged classifier's slug/name+city/token/raw-ID
 * collision predicates. Pinned NIRF IDs have the strict format below; any
 * unexpected future source identity falls back to the complete snapshot. */
export function createRankedCollegeCandidateIndex<T extends CollegeIdentity>(colleges: T[], sources: readonly ReviewedInstitution[]): (row: ReviewedInstitution) => T[] {
    const knownTokens = new Set(sources.map(row => row.sourceId).filter(validNirfId));
    const bySlug: Positions = new Map(), byNameCity: Positions = new Map(), byToken: Positions = new Map(), byId: Positions = new Map();
    try {
        for (const [position, college] of colleges.entries()) {
            const name = String(college.name).toLowerCase();
            add(byId, String(college._id), position);
            if (typeof college.slug === 'string') add(bySlug, college.slug, position);
            if (typeof college.cityName === 'string') add(byNameCity, tuple(name, college.cityName), position);
            if (typeof college.dataSourceNote === 'string' && knownTokens.size) {
                // Literal token matches anywhere, including nested punctuation,
                // exactly as note.includes('(' + row.sourceId + ')'). Iterate
                // lazily; only retain pinned tokens, not arbitrary legacy notes.
                const seen = new Set<string>();
                for (const token of college.dataSourceNote.matchAll(/\((IR-[A-Z]+-[A-Z]+-\d+)\)/g)) {
                    const key = token[1];
                    if (knownTokens.has(key) && !seen.has(key)) {
                        seen.add(key);
                        add(byToken, key, position);
                        if (seen.size === knownTokens.size) break;
                    }
                }
            }
        }
    } catch { return () => colleges; }
    return row => !knownTokens.has(row.sourceId) ? colleges : orderedUnion(colleges,
        bySlug.get(expectedCollegeSlug(row)),
        byNameCity.get(tuple(row.name.toLowerCase(), row.city)),
        byToken.get(row.sourceId),
        byId.get(expectedImportId('college:' + row.sourceId)));
}

/** Exact superset of unchanged ranking predicates: deterministic raw ID
 * regardless of publisher, or NIRF + strict year/category and exact name
 * or linked candidate raw college ID. Keep all statuses and original order. */
export function createRankedRankingCandidateIndex<T extends RankingIdentity>(rankings: T[]): (row: ReviewedInstitution, colleges: readonly CollegeIdentity[]) => T[] {
    const byId: Positions = new Map(), byName: Positions = new Map(), byCollege: Positions = new Map();
    try {
        for (const [position, rank] of rankings.entries()) {
            add(byId, String(rank._id), position);
            const collegeId = String(rank.college);
            if (rank.publisher !== 'NIRF' || typeof rank.year !== 'number' || !Number.isFinite(rank.year) || typeof rank.categoryName !== 'string') continue;
            if (typeof rank.collegeName === 'string') add(byName, tuple(rank.year, rank.categoryName, rank.collegeName), position);
            add(byCollege, tuple(rank.year, rank.categoryName, collegeId), position);
        }
    } catch { return () => rankings; }
    return (row, colleges) => {
        if (!Number.isFinite(row.rankingYear)) return rankings;
        const collegeIds = new Set(colleges.map(college => String(college._id)));
        return orderedUnion(rankings,
            byId.get(expectedImportId('ranking:' + row.sourceId + ':' + row.rankingYear)),
            byName.get(tuple(row.rankingYear, row.category, row.name)),
            ...[...collegeIds].map(id => byCollege.get(tuple(row.rankingYear, row.category, id))));
    };
}
