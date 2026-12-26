import { describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { College, Ranking } from '@/db/models/college.model';
import { MANIFEST_COHORTS } from '@/lib/admin/manifest-coverage';
import { expectedCollegeSlug, expectedImportId } from '@/lib/admin/import-review';
import { getManifestCoverage } from '@/services/admin/manifest-coverage.service';

const actor = { roles: ['super_admin'], permissions: ['college.read', 'college.update', 'ranking.manage'] };
describe('manifest coverage Mongo projections', () => {
    it('matches exact published ranked and neutral identities, preserves archives and excludes unrelated stored fields', async () => {
        const ranked = MANIFEST_COHORTS[0].sources[0], neutral = MANIFEST_COHORTS[5].sources[0], archived = MANIFEST_COHORTS[0].sources[1];
        if (ranked.kind !== 'ranked' || neutral.kind !== 'neutral' || archived.kind !== 'ranked') throw new Error('Unexpected source fixture');
        const r = ranked.institution, n = neutral.institution, a = archived.institution;
        const rId = new Types.ObjectId(expectedImportId('college:' + r.sourceId)), nId = new Types.ObjectId(expectedImportId('college:' + n.sourceId));
        await College.collection.insertMany([
            { _id: rId, name: r.name, slug: expectedCollegeSlug(r), cityName: r.city, stateName: r.state, ownership: r.ownership, status: 'published', dataSourceNote: '(' + r.sourceId + ')', contact: { phone: 'fixture-private-phone', website: r.website } },
            { _id: nId, name: n.name, aliases: n.aliases, cityName: n.city, stateName: n.state, ownership: n.ownership, status: 'published', contact: { website: n.website, email: 'fixture-private-email' }, dataSourceNote: `Official institution identity (${n.sourceId}): ${n.governmentSource}. Campus: ${n.locationSource}. Rank and other metrics not verified.` },
            { _id: new Types.ObjectId(expectedImportId('college:' + a.sourceId)), name: a.name, slug: expectedCollegeSlug(a), cityName: a.city, stateName: a.state, ownership: a.ownership, status: 'published', isDeleted: true },
        ]);
        await Ranking.collection.insertOne({ _id: new Types.ObjectId(expectedImportId('ranking:' + r.sourceId + ':' + r.rankingYear)), publisher: 'NIRF', year: r.rankingYear, categoryName: r.category, college: rId, collegeName: r.name, rank: r.rank, score: r.score, sourceUrl: r.rankingSource, status: 'active' });
        const report = await getManifestCoverage(actor);
        expect(report?.counts).toEqual({ published_exact: 2, protected: 1, missing: 282, conflict: 0 });
        expect(JSON.stringify(report)).not.toContain('fixture-private');
    });
    it('fails complete comparison instead of truncating excessive legacy alias data', async () => {
        await College.collection.insertOne({ name: 'Fixture', aliases: Array.from({ length: 101 }, (_, i) => 'Alias ' + i) });
        expect(await getManifestCoverage(actor)).toBeNull();
    });
});
