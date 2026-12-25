import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
// Registers every model: getCollegeBySlug populates Exam and CourseCategory.
import '@/db/models';
import { College } from '@/db/models/college.model';
import { State, City } from '@/db/models/geo.model';
import { Exam } from '@/db/models/exam.model';
import { findCourseIdBySlug } from '@/db/repositories/course.repository';
import { findExamIdBySlug } from '@/db/repositories/exam.repository';
import { Course, CourseCategory } from '@/db/models/course.model';
import { DEMO_DATA_NOTICE } from '@/config/constants';
import { PUBLIC_COLLEGE_FILTER, DEMO_COLLEGE_SLUGS } from '@/config/demo-catalog';
import {
    adjustCollegeSavedCount,
    buildCollegeFilter,
    collegeAutocomplete,
    countPublishedColleges,
    getCollegeBySlug,
    getCollegeBySlugHistory,
    getCollegesBySlugs,
    listColleges,
    loadCollegeFacets,
} from '@/db/repositories/college.repository';

const STATE_ID = new Types.ObjectId();
const CITY_ID = new Types.ObjectId();

async function seedCollege(overrides: Record<string, unknown> = {}) {
    return College.create({
        name: 'Indian Institute of Technology Bombay',
        slug: 'iit-bombay',
        shortName: 'IIT Bombay',
        state: STATE_ID,
        stateName: 'Maharashtra',
        city: CITY_ID,
        cityName: 'Mumbai',
        ownership: 'Government',
        status: 'published',
        ...overrides,
    });
}

describe('buildCollegeFilter', () => {
    it('always constrains the query to published colleges', () => {
        expect(buildCollegeFilter({})).toEqual(PUBLIC_COLLEGE_FILTER);
    });

    it('searches name, short name, city, state and aliases for a free-text term', () => {
        const filter = buildCollegeFilter({ q: 'iit' });

        const concept = filter.$or?.[0]?.$and?.[0]?.$or;
        expect(concept?.map((field) => Object.keys(field)[0])).toEqual(['name', 'shortName', 'aliases', 'cityName', 'stateName', 'slug']);
        expect(concept?.[0]?.name.test('Indian Institute of Technology Delhi')).toBe(true);
        expect(concept?.[0]?.name.test('IIT Delhi')).toBe(true);
    });

    it('escapes regex metacharacters in the free-text term', () => {
        const filter = buildCollegeFilter({ q: '.*' });

        const pattern = filter.$or?.[0]?.$and?.[0]?.$or?.[0]?.name;
        expect(pattern).toBeInstanceOf(RegExp);
        expect(pattern.test('Indian Institute of Technology Delhi')).toBe(false);
    });

    it('maps reference ids onto their document fields', () => {
        expect(
            buildCollegeFilter({
                stateId: 'state-1',
                cityId: 'city-1',
                courseId: 'course-1',
                categoryId: 'category-1',
                examId: 'exam-1',
            }),
        ).toEqual({
            ...PUBLIC_COLLEGE_FILTER,
            state: 'state-1',
            city: 'city-1',
            courses: 'course-1',
            categories: 'category-1',
            examsAccepted: 'exam-1',
        });
    });

    it('turns multi-value facets into $in clauses', () => {
        expect(
            buildCollegeFilter({
                ownership: ['Government', 'Private'],
                approval: ['AICTE'],
                accreditation: ['NAAC A++'],
            }),
        ).toMatchObject({
            ownership: { $in: ['Government', 'Private'] },
            approvals: { $in: ['AICTE'] },
            accreditation: { $in: ['NAAC A++'] },
        });
    });

    it('excludes unranked colleges from a ranking ceiling', () => {
        // Without the `$gt: 0` guard a college with no NIRF rank would sort first.
        expect(buildCollegeFilter({ rankingMax: 100 })['ranking.nirfOverall']).toEqual({
            $lte: 100,
            $gt: 0,
        });
    });

    it('builds a bounded fee range from either or both bounds', () => {
        expect(buildCollegeFilter({ feeMin: 50_000 })['feeRange.min']).toEqual({ $gte: 50_000 });
        expect(buildCollegeFilter({ feeMax: 200_000 })['feeRange.min']).toEqual({ $gte: 0, $lte: 200_000 });
        expect(buildCollegeFilter({ feeMax: 0 })).toMatchObject({ 'feeRange.currency': 'INR', 'feeRange.min': { $gte: 0, $lte: 0 } });
        expect(buildCollegeFilter({ feeMin: 1, feeMax: 2 })['feeRange.min']).toEqual({
            $gte: 1,
            $lte: 2,
        });
    });

    it('maps the remaining scalar facets', () => {
        expect(
            buildCollegeFilter({
                studyMode: 'Full Time',
                ratingMin: 4,
                hostel: true,
                placementMin: 80,
                featured: true,
            }),
        ).toMatchObject({
            studyModes: 'Full Time',
            'rating.overall': { $gte: 4, $lte: 5 },
            'rating.count': { $gt: 0 },
            hostelAvailable: true,
            'placement.placementPercentage': { $gte: 80, $lte: 100 },
            isFeatured: true,
        });
    });

    it('leaves falsy facets out of the filter entirely', () => {
        const filter = buildCollegeFilter({ ownership: [], hostel: false, featured: false, q: '' });

        expect(filter).toEqual(PUBLIC_COLLEGE_FILTER);
    });
});

describe('listColleges', () => {
    it('keeps known synthetic institutions in admin data but out of every public read', async () => {
        const slug = DEMO_COLLEGE_SLUGS[0]!;
        await seedCollege({ name: 'Northfield Institute of Technology', slug, dataSourceNote: DEMO_DATA_NOTICE, isVerified: true });
        await seedCollege();
        expect((await listColleges({})).items.map((row) => row.slug)).toEqual(['iit-bombay']);
        expect(await getCollegeBySlug(slug)).toBeNull();
        expect(await getCollegesBySlugs([slug])).toEqual([]);
        expect(await collegeAutocomplete('Northfield')).toEqual([]);
        expect(await countPublishedColleges()).toBe(1);
        expect(await College.countDocuments({ slug })).toBe(1);
    });

    it('does not suppress a legacy slug when an editor replaced its source data', async () => {
        const slug = DEMO_COLLEGE_SLUGS[0]!;
        await seedCollege({ slug, name: 'Reviewed replacement', dataSourceNote: 'Confirmed by editor against official source.' });
        expect((await getCollegeBySlug(slug))?.name).toBe('Reviewed replacement');
    });

    it('returns only published colleges', async () => {
        await seedCollege();
        await seedCollege({ name: 'Draft College', slug: 'draft-college', status: 'draft' });
        await seedCollege({ name: 'Archived College', slug: 'archived-college', status: 'archived' });

        const result = await listColleges({});

        expect(result.items.map((college) => college.slug)).toEqual(['iit-bombay']);
    });

    it('excludes soft-deleted rows from both the page and the total', async () => {
        await seedCollege();
        await seedCollege({ name: 'Removed College', slug: 'removed-college', isDeleted: true });

        const result = await listColleges({});

        expect(result.items).toHaveLength(1);
        expect(result.total).toBe(1);
    });

    it('reports page, pageSize, total, hasNext and hasPrev', async () => {
        await Promise.all(
            Array.from({ length: 5 }, (_, index) =>
                seedCollege({ name: `College ${index}`, slug: `college-${index}` }),
            ),
        );

        const first = await listColleges({ pageSize: 2 });
        const second = await listColleges({ page: 2, pageSize: 2 });
        const last = await listColleges({ page: 3, pageSize: 2 });

        expect(first).toMatchObject({ page: 1, pageSize: 2, total: 5, hasNext: true, hasPrev: false });
        expect(second).toMatchObject({ page: 2, hasNext: true, hasPrev: true });
        expect(last).toMatchObject({ page: 3, hasNext: false, hasPrev: true });
    });

    it('sorts alphabetically for name-asc', async () => {
        await seedCollege({ name: 'Zed Institute', slug: 'zed-institute' });
        await seedCollege({ name: 'Alpha Institute', slug: 'alpha-institute' });

        const result = await listColleges({ sort: 'name-asc' });

        expect(result.items.map((college) => college.slug)).toEqual([
            'alpha-institute',
            'zed-institute',
        ]);
    });

    it('sorts by cheapest fee first for fee-low', async () => {
        await seedCollege({ name: 'Costly', slug: 'costly', feeRange: { min: 900_000 } });
        await seedCollege({ name: 'Cheap', slug: 'cheap', feeRange: { min: 50_000 } });

        const result = await listColleges({ sort: 'fee-low' });

        expect(result.items.map((college) => college.slug)).toEqual(['cheap', 'costly']);
    });

    it('sorts by NIRF rank ascending for ranking', async () => {
        await seedCollege({ name: 'Rank 9', slug: 'rank-9', ranking: { nirfOverall: 9 } });
        await seedCollege({ name: 'Rank 2', slug: 'rank-2', ranking: { nirfOverall: 2 } });

        const result = await listColleges({ sort: 'ranking' });

        expect(result.items.map((college) => college.slug)).toEqual(['rank-2', 'rank-9']);
    });

    it('falls back to the relevance sort for an unknown sort key', async () => {
        await seedCollege({ name: 'Plain', slug: 'plain' });
        await seedCollege({ name: 'Featured', slug: 'featured', isFeatured: true });

        const result = await listColleges({ sort: 'not-a-sort' });

        expect(result.items.map((college) => college.slug)).toEqual(['featured', 'plain']);
    });

    it('returns card fields only, never the heavy HTML blocks', async () => {
        await seedCollege({ overviewHtml: '<p>long</p>', admissionsHtml: '<p>long</p>' });

        const [college] = (await listColleges({})).items;

        expect(college?.name).toBe('Indian Institute of Technology Bombay');
        expect(college?.overviewHtml).toBeUndefined();
        expect(college?.admissionsHtml).toBeUndefined();
    });

    it('applies the built filter to the listing', async () => {
        await seedCollege();
        await seedCollege({ name: 'Private College', slug: 'private-college', ownership: 'Private' });

        const result = await listColleges({ ownership: ['Private'] });

        expect(result.items.map((college) => college.slug)).toEqual(['private-college']);
    });
});

describe('getCollegeBySlug', () => {
    it('finds a published college by slug', async () => {
        await seedCollege();

        expect((await getCollegeBySlug('iit-bombay'))?.name).toBe(
            'Indian Institute of Technology Bombay',
        );
    });

    it('ignores unpublished and soft-deleted rows', async () => {
        await seedCollege({ slug: 'draft-one', name: 'Draft One', status: 'draft' });
        await seedCollege({ slug: 'deleted-one', name: 'Deleted One', isDeleted: true });

        expect(await getCollegeBySlug('draft-one')).toBeNull();
        expect(await getCollegeBySlug('deleted-one')).toBeNull();
    });
});

describe('getCollegeBySlugHistory', () => {
    it('resolves a renamed college through its slug history', async () => {
        await seedCollege({
            slug: 'iit-bombay-powai',
            slugHistory: [{ slug: 'iit-bombay', changedAt: new Date() }],
        });

        const college = await getCollegeBySlugHistory('iit-bombay');

        expect(college?.slug).toBe('iit-bombay-powai');
    });

    it('returns null for a slug that was never used', async () => {
        await seedCollege();

        expect(await getCollegeBySlugHistory('some-other-slug')).toBeNull();
    });

    it('does not resolve history for an unpublished college', async () => {
        await seedCollege({
            slug: 'now-draft',
            status: 'draft',
            slugHistory: [{ slug: 'was-published', changedAt: new Date() }],
        });

        expect(await getCollegeBySlugHistory('was-published')).toBeNull();
    });
});

describe('getCollegesBySlugs', () => {
    it('returns an empty list without querying for an empty input', async () => {
        await seedCollege();

        expect(await getCollegesBySlugs([])).toEqual([]);
    });

    it('returns the requested published colleges sorted by name', async () => {
        await seedCollege({ name: 'Zeta College', slug: 'zeta' });
        await seedCollege({ name: 'Alpha College', slug: 'alpha' });

        const rows = await getCollegesBySlugs(['zeta', 'alpha']);

        expect(rows.map((college) => college.slug)).toEqual(['alpha', 'zeta']);
    });

    it('caps a comparison at four colleges', async () => {
        await Promise.all(
            Array.from({ length: 6 }, (_, index) =>
                seedCollege({ name: `Compare ${index}`, slug: `compare-${index}` }),
            ),
        );

        const rows = await getCollegesBySlugs([
            'compare-0',
            'compare-1',
            'compare-2',
            'compare-3',
            'compare-4',
            'compare-5',
        ]);

        expect(rows).toHaveLength(4);
    });

    it('skips unpublished slugs', async () => {
        await seedCollege({ name: 'Published', slug: 'published-one' });
        await seedCollege({ name: 'Draft', slug: 'draft-one', status: 'draft' });

        const rows = await getCollegesBySlugs(['published-one', 'draft-one']);

        expect(rows.map((college) => college.slug)).toEqual(['published-one']);
    });
});

describe('collegeAutocomplete', () => {
    it('matches on name, short name and aliases', async () => {
        await seedCollege({ name: 'Sardar Patel Institute', slug: 'spit', shortName: 'SPIT' });
        await seedCollege({ name: 'Somaiya Vidyavihar', slug: 'somaiya', aliases: ['KJ Somaiya'] });

        expect((await collegeAutocomplete('spit')).map((row) => row.slug)).toEqual(['spit']);
        expect((await collegeAutocomplete('kj somaiya')).map((row) => row.slug)).toEqual(['somaiya']);
    });

    it('treats a regex metacharacter in the term as a literal', async () => {
        await seedCollege();

        // Unescaped, `.*` would match every college — proving the escaping is real.
        await expect(collegeAutocomplete('.*')).resolves.toEqual([]);
    });

    it('respects the requested limit', async () => {
        await Promise.all(
            Array.from({ length: 5 }, (_, index) =>
                seedCollege({ name: `Suggest ${index}`, slug: `suggest-${index}` }),
            ),
        );

        expect(await collegeAutocomplete('Suggest', 2)).toHaveLength(2);
    });

    it('never suggests an unpublished college', async () => {
        await seedCollege({ name: 'Hidden Suggest', slug: 'hidden-suggest', status: 'draft' });

        expect(await collegeAutocomplete('Hidden')).toEqual([]);
    });
});

describe('countPublishedColleges', () => {
    it('counts published rows only', async () => {
        await seedCollege();
        await seedCollege({ name: 'Draft', slug: 'draft-count', status: 'draft' });

        expect(await countPublishedColleges()).toBe(1);
    });

    it('excludes soft-deleted rows', async () => {
        await seedCollege();
        await seedCollege({ name: 'Gone', slug: 'gone-count', isDeleted: true });

        expect(await countPublishedColleges()).toBe(1);
    });

    it('narrows the count with an extra filter', async () => {
        await seedCollege();
        await seedCollege({ name: 'Private', slug: 'private-count', ownership: 'Private' });

        expect(await countPublishedColleges({ ownership: 'Private' })).toBe(1);
    });
});

describe('adjustCollegeSavedCount', () => {
    it('increments and decrements the denormalised counter', async () => {
        const college = await seedCollege();
        const id = String(college._id);

        await adjustCollegeSavedCount(id, 1);
        expect((await College.findById(id).lean())?.savedCount).toBe(1);

        await adjustCollegeSavedCount(id, -1);
        expect((await College.findById(id).lean())?.savedCount).toBe(0);
    });

    it('does not drive the counter below zero and does not add a published shortlist contribution to an archived record', async () => {
        const college = await seedCollege();
        const id = String(college._id);
        await adjustCollegeSavedCount(id, -1);
        await adjustCollegeSavedCount(id, -1);
        expect((await College.findById(id).lean())?.savedCount).toBe(0);
        await College.updateOne({ _id: college._id }, { $set: { status: 'archived' } });
        await adjustCollegeSavedCount(id, 1);
        expect((await College.findById(id).lean())?.savedCount).toBe(0);
    });

    it('leaves other colleges untouched', async () => {
        const target = await seedCollege();
        const other = await seedCollege({ name: 'Other', slug: 'other-college' });

        await adjustCollegeSavedCount(String(target._id), 1);

        expect((await College.findById(other._id).lean())?.savedCount).toBe(0);
    });
});

describe('college directory facets', () => {
    it('retains every group when collections are empty', async () => {
        expect(await loadCollegeFacets()).toEqual({ ownership: [], states: [], cities: [], categories: [], exams: [], approvals: [], accreditation: [], modes: [], ranking: [], fees: [], rating: [], placement: [], hostel: [] });
    });

    it('counts real public college links, not stale counters, duplicates, draft, deleted or demo records', async () => {
        await State.collection.insertMany([
            { _id: STATE_ID, slug: 'maharashtra', name: 'Maharashtra', displayOrder: 1, status:'active', collegeCount: 999 },
            { slug: 'unused', name: 'Unused State', displayOrder: 0, status:'active', collegeCount: 999 },
        ]);
        await City.collection.insertOne({ _id: CITY_ID,slug:'mumbai',name:'Mumbai',status:'active',collegeCount:999,state:STATE_ID });
        const category = await CourseCategory.collection.insertOne({ status:'active',name:'Engineering',slug:'engineering',collegeCount:999 });
        await CourseCategory.collection.insertOne({ status:'active',name:'Unused Law',slug:'unused-law',collegeCount:999 });
        const exams = await Exam.collection.insertMany([
            { slug:'visible',shortName:'Visible',status:'published' },
            { slug:'deleted',shortName:'Deleted',status:'published',isDeleted:true },
            { slug:'draft',shortName:'Draft',status:'draft' },
            { slug:'unused',shortName:'Unused',status:'published' },
        ]);
        const active = await seedCollege({
            categories:[category.insertedId, category.insertedId], examsAccepted:[exams.insertedIds[0],exams.insertedIds[1],exams.insertedIds[2]],
            approvals:['UGC','UGC'], accreditation:['NAAC A'], studyModes:['Full Time','Full Time'],
            feeRange:{min:0,currency:'INR'}, ranking:{nirfOverall:12,year:2025},
            rating:{overall:4.5,count:2}, placement:{placementPercentage:90}, hostelAvailable:true,
        });
        await seedCollege({slug:'other',feeRange:{min:0,currency:'USD'},rating:{overall:5,count:0}});
        await seedCollege({ slug:'draft',status:'draft',approvals:['AICTE'],feeRange:{min:0,currency:'INR'} });
        await seedCollege({ slug:'removed',isDeleted:true,approvals:['AICTE'],feeRange:{min:0,currency:'INR'} });
        await seedCollege({ slug:DEMO_COLLEGE_SLUGS[0],dataSourceNote:DEMO_DATA_NOTICE,approvals:['AICTE'],feeRange:{min:0,currency:'INR'} });
        const facets = await loadCollegeFacets();
        expect(facets.ownership).toEqual([{label:'Government',value:'Government',count:2}]);
        expect(facets.states).toEqual([{id:String(STATE_ID),label:'Maharashtra',value:'maharashtra',count:2}]);
        expect(facets.cities).toEqual([{id:String(CITY_ID),label:'Mumbai',value:'mumbai',count:2}]);
        expect(facets.categories).toEqual([{id:String(category.insertedId),label:'Engineering',value:'engineering',count:1}]);
        expect(facets.exams).toEqual([{ label:'Visible',value:'visible' }]);
        expect(facets.approvals).toEqual([{label:'UGC',value:'UGC',count:1}]);
        expect(facets.accreditation).toEqual([{label:'NAAC A',value:'NAAC A',count:1}]);
        expect(facets.modes).toEqual([{label:'Full Time',value:'Full Time',count:2}]);
        for (const group of [facets.ranking,facets.fees,facets.rating,facets.placement,facets.hostel]) {
            expect(group.length).toBeGreaterThan(0);
            expect(group.every(option=>option.count===1)).toBe(true);
        }
        const zeroFees = await listColleges({ feeMax: 0 });
        expect(zeroFees.items.map(row => String(row._id))).toEqual([String(active._id)]);
        const rated = await listColleges({ratingMin:4});
        expect(rated.items.map(row => String(row._id))).toEqual([String(active._id)]);
    });

    it('does not resolve hidden or deleted course/exam slugs in public filters', async () => {
        await Course.collection.insertMany([
            {slug:'course-public',status:'published'},
            {slug:'course-draft',status:'draft'},
            {slug:'course-deleted',status:'published',isDeleted:true},
        ]);
        await Exam.collection.insertMany([
            {slug:'exam-public',status:'published'},
            {slug:'exam-draft',status:'draft'},
            {slug:'exam-deleted',status:'published',isDeleted:true},
        ]);
        expect(await findCourseIdBySlug('course-public')).toEqual(expect.any(String));
        expect(await findExamIdBySlug('exam-public')).toEqual(expect.any(String));
        for (const slug of ['course-draft','course-deleted','course-missing']) expect(await findCourseIdBySlug(slug)).toBeNull();
        for (const slug of ['exam-draft','exam-deleted','exam-missing']) expect(await findExamIdBySlug(slug)).toBeNull();
    });
});
