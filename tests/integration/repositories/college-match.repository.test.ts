import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import '@/db/models';
import { College } from '@/db/models/college.model';
import { CourseCategory } from '@/db/models/course.model';
import { State, City } from '@/db/models/geo.model';
import { loadMatchCatalogueReferences, listMatchedColleges } from '@/db/repositories/college-match.repository';
import { getCollegeMatchPageData } from '@/services/college-match.service';

const stateId = new Types.ObjectId();
const cityId = new Types.ObjectId();
const disciplineId = new Types.ObjectId();
const otherDiscipline = new Types.ObjectId();

async function seedMatchCatalogue() {
    // This test runs only in the project's ephemeral MongoMemoryServer database.
    // Synthetic fixtures cannot leave that database and are never public data.
    await State.collection.insertOne({ _id: stateId, name: 'Test State', slug: 'test-state', status: 'active', collegeCount: 0, code: 'TS' });
    await City.collection.insertOne({ _id: cityId, state: stateId, stateName: 'Test State', name: 'Test City', slug: 'test-city', status: 'active', collegeCount: 0 });
    await CourseCategory.collection.insertMany([
        { _id: disciplineId, name: 'Engineering', slug: 'engineering', status: 'active', collegeCount: 0 },
        { _id: otherDiscipline, name: 'Unpublished-only discipline', slug: 'unused', status: 'active', collegeCount: 999 },
    ]);

    const base = {
        status: 'published', state: stateId, city: cityId, stateName: 'Test State', cityName: 'Test City',
        ownership: 'Government', categories: [disciplineId], isDeleted: false,
    };
    const source = 'Annual tuition fee source verified: https://institution.edu.in/fees';
    await College.collection.insertMany([
        { ...base, name: 'Z within', slug: 'z-within', isVerified: true, dataSourceNote: source, feeRange: { min: 50000, max: 90000, currency: 'INR' } },
        { ...base, name: 'Y partial', slug: 'y-partial', isVerified: true, dataSourceNote: source, feeRange: { min: 75000, max: 120000, currency: 'INR' } },
        { ...base, name: 'A unknown', slug: 'a-unknown', isVerified: true, dataSourceNote: 'NIRF institution source only', feeRange: { min: 1, max: 2, currency: 'INR' } },
        { ...base, name: 'B legacy fee', slug: 'b-legacy-fee', isVerified: true, dataSourceNote: 'Annual fee source verified: https://institution.edu.in/fees', feeRange: { min: 0, max: 0, currency: 'INR' } },
        { ...base, name: 'C unsafe URL', slug: 'c-unsafe-url', isVerified: true, dataSourceNote: 'Annual tuition fee source verified: https://institution.edu.in@other.edu.in/fees', feeRange: { min: 0, max: 0, currency: 'INR' } },
        { ...base, name: 'B above', slug: 'b-above', isVerified: true, dataSourceNote: source, feeRange: { min: 120000, max: 150000, currency: 'INR' } },
        { ...base, name: 'Private Institution', slug: 'private-institution', ownership: 'Private', isVerified: false },
        { ...base, name: 'Hidden draft', slug: 'hidden-draft', status: 'draft', categories: [otherDiscipline] },
        { ...base, name: 'Hidden deleted', slug: 'hidden-deleted', isDeleted: true, categories: [otherDiscipline] },
        { ...base, name: 'Demo fixture', slug: 'demo-fixture', isVerified: true, dataSourceNote: 'Demonstration data', categories: [otherDiscipline] },
    ]);
}

describe('published catalogue matcher repository', () => {
    it('derives choices from actual public associations, ignoring stale counts and draft/deleted/demo references', async () => {
        await seedMatchCatalogue();
        const references = await loadMatchCatalogueReferences();
        expect(references.disciplines).toEqual([{ id: String(disciplineId), label: 'Engineering', value: 'engineering' }]);
        expect(references.states).toEqual([{ id: String(stateId), label: 'Test State', value: 'test-state' }]);
        expect(references.cities).toEqual([{ id: String(cityId), stateId: String(stateId), label: 'Test City', value: 'test-city' }]);
        expect(references.ownership).toEqual(['Government', 'Private']);
    });

    it('matches exact catalogue IDs and globally sorts verified within/overlap, unknown, then above-target', async () => {
        await seedMatchCatalogue();
        const data = await getCollegeMatchPageData({ run: '1', discipline: 'engineering', state: 'test-state', city: 'test-city', ownership: 'Government', budget: '100000' });
        expect(data.unavailable).toBe(false);
        expect(data.issues).toEqual([]);
        expect(data.result?.total).toBe(6);
        expect(data.result?.colleges.map((college) => [college.slug, college.budgetStatus])).toEqual([
            ['z-within', 'within'], ['y-partial', 'partial'], ['a-unknown', 'unknown'], ['b-legacy-fee', 'unknown'], ['c-unsafe-url', 'unknown'], ['b-above', 'above'],
        ]);
        expect(data.result?.colleges.find(({ slug }) => slug === 'a-unknown')?.annualFee).toBeNull();

        const alphabetical = await listMatchedColleges({
            disciplineId: String(disciplineId), stateId: String(stateId), cityId: String(cityId), ownership: 'Government', annualBudget: null,
        }, 1);
        expect(alphabetical.items.map(({ slug }) => slug)).toEqual(['a-unknown', 'b-above', 'b-legacy-fee', 'c-unsafe-url', 'y-partial', 'z-within']);
    });
});
