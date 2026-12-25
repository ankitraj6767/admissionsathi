import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { College, Ranking } from '@/db/models/college.model';
import { getImportReview } from '@/services/admin/import-review.service';
import { expectedCollegeSlug, expectedImportId, selectedCohort } from '@/lib/admin/import-review';

describe('import review Mongo identity projection', () => {
    it('finds deleted records, ranking-only conflicts and deterministic collisions without raw note exposure', async () => {
        const cohort = selectedCohort('1');
        const [existing, orphaned, collision] = cohort.institutions;
        const id = new Types.ObjectId();
        await College.collection.insertMany([
            { _id: id, name: existing.name, slug: expectedCollegeSlug(existing), cityName: existing.city, stateName: existing.state,
                isDeleted: true, status: 'archived', dataSourceNote: 'Do not return this note (' + existing.sourceId + ')' },
            { _id: new Types.ObjectId(expectedImportId('college:' + collision.sourceId)), name: 'Unrelated identity', slug: 'unrelated', cityName: 'Unrelated city', status: 'published' },
        ]);
        await Ranking.collection.insertMany([
            { college: id, collegeName: existing.name, publisher: 'NIRF', year: existing.rankingYear, categoryName: existing.category,
                rank: existing.rank, score: existing.score, sourceUrl: existing.rankingSource, status: 'active' },
            { college: new Types.ObjectId(), collegeName: orphaned.name, publisher: 'NIRF', year: orphaned.rankingYear, categoryName: orphaned.category,
                rank: orphaned.rank, score: orphaned.score, sourceUrl: orphaned.rankingSource, status: 'active' },
        ]);
        const report = await getImportReview({ roles: ['content_editor'], permissions: ['college.read'] }, '1');
        expect(report).not.toBeNull();
        expect(report?.counts).toEqual({ existing: 1, missing: cohort.institutions.length - 3, conflict: 2 });
        expect(report?.rows[0]).toMatchObject({ state: 'existing', ranking: 'matching', matched: [{ deleted: true, status: 'archived' }] });
        expect(report?.rows[1]).toMatchObject({ state: 'conflict', ranking: 'conflict', matched: [] });
        expect(report?.rows[2].state).toBe('conflict');
        expect(JSON.stringify(report)).not.toContain('Do not return this note');
    });
});
