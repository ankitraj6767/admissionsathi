import 'server-only';
import { listCutoffsForCollege } from '@/db/repositories/predictor.repository';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';

export interface CutoffGroup {
    label: string;
    count: number;
    rows: {
        id: string;
        year: number;
        round: number;
        category: string;
        quota: string;
        closingRank?: number;
        closingPercentile?: number;
        seats?: number;
    }[];
}

// Use the published college's canonical slug. Keep the first 12 groups in
// query order and count every matching row, even after the table is full.
export const getCollegeCutoffGroups = cached(
    async (collegeSlug: string) => {
        const groups = new Map<string, CutoffGroup>();
        for (const row of await listCutoffsForCollege(collegeSlug, 300)) {
            const label = `${row.examShortName ?? 'Exam'} • ${row.branchName}`;
            let group = groups.get(label);
            if (!group) {
                if (groups.size === 12) continue;
                group = { label, count: 0, rows: [] };
                groups.set(label, group);
            }
            group.count++;
            if (group.rows.length < 12) {
                const { _id, year, round, category, quota, closingRank, closingPercentile, seats } = row;
                group.rows.push({ id: String(_id), year, round, category, quota, closingRank, closingPercentile, seats });
            }
        }
        return Array.from(groups.values());
    },
    ['published-college-cutoffs-v1'],
    { tags: [CACHE_TAGS.colleges, CACHE_TAGS.predictors], revalidate: CACHE_TTL.medium },
);
