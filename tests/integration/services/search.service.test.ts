import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { College } from '@/db/models/college.model';
import { Course } from '@/db/models/course.model';
import { Exam } from '@/db/models/exam.model';
import { SearchQuery, SearchSynonym } from '@/db/models/system.model';
import { recordAutocompleteQueries } from '@/services/analytics-collector.service';
import { globalSearch, logSearchQuery } from '@/services/search.service';

// These calls exercise search with a real MongoDB but outside a Next request.
vi.mock('next/cache', () => ({ unstable_cache: <T>(load: T) => load }));

async function seedCollege(overrides: Record<string, unknown> = {}) {
    return College.create({
        name: 'Delhi Technological University',
        slug: 'delhi-technological-university',
        shortName: 'DTU',
        state: new Types.ObjectId(),
        stateName: 'Delhi',
        city: new Types.ObjectId(),
        cityName: 'New Delhi',
        ownership: 'Government',
        status: 'published',
        ...overrides,
    });
}

async function seedCourse(overrides: Record<string, unknown> = {}) {
    return Course.create({
        name: 'Delhi Design Diploma',
        slug: 'delhi-design-diploma',
        category: new Types.ObjectId(),
        categoryName: 'Design',
        level: 'Diploma',
        durationMonths: 24,
        durationLabel: '2 Years',
        status: 'published',
        ...overrides,
    });
}

async function seedExam(overrides: Record<string, unknown> = {}) {
    return Exam.create({
        name: 'Delhi Entrance Examination',
        shortName: 'DEE',
        slug: 'delhi-entrance-examination',
        conductingBody: 'Delhi Board',
        level: 'State',
        category: 'Engineering',
        examYear: 2026,
        status: 'published',
        ...overrides,
    });
}

describe('globalSearch', () => {
    it('returns nothing for a term shorter than two characters', async () => {
        await seedCollege();

        const response = await globalSearch('d');

        expect(response).toMatchObject({ groups: [], total: 0, tookMs: 0 });
    });

    it('groups hits across colleges, courses and exams', async () => {
        await seedCollege();
        await seedCourse();
        await seedExam();

        const response = await globalSearch('delhi');

        expect(response.groups.map((group) => group.type)).toEqual(['college', 'course', 'exam']);
        expect(response.total).toBe(3);
    });

    it('builds the public url and a sublabel for each hit type', async () => {
        await seedCollege();
        await seedCourse();

        const response = await globalSearch('delhi');
        const college = response.groups.find((group) => group.type === 'college')?.hits[0];
        const course = response.groups.find((group) => group.type === 'course')?.hits[0];

        expect(college).toMatchObject({
            url: '/colleges/delhi-technological-university',
            sublabel: 'New Delhi, Delhi',
        });
        expect(course).toMatchObject({ url: '/courses/delhi-design-diploma', meta: 'Diploma' });
    });

    it('omits a group that has no hits', async () => {
        await seedCollege();

        const response = await globalSearch('delhi');

        expect(response.groups.map((group) => group.type)).toEqual(['college']);
    });

    it('respects limitPerGroup', async () => {
        await Promise.all(
            Array.from({ length: 4 }, (_, index) =>
                seedCollege({ name: `Delhi College ${index}`, slug: `delhi-college-${index}` }),
            ),
        );

        const response = await globalSearch('delhi', { limitPerGroup: 2 });

        expect(response.groups[0]?.hits).toHaveLength(2);
        expect(response.total).toBe(2);
    });

    it('searches only the requested entity types', async () => {
        await seedCollege();
        await seedCourse();

        const response = await globalSearch('delhi', { types: ['course'] });

        expect(response.groups.map((group) => group.type)).toEqual(['course']);
    });

    it('never returns unpublished rows', async () => {
        await seedCollege({ slug: 'draft-delhi-college', name: 'Draft Delhi College', status: 'draft' });

        expect(await globalSearch('delhi')).toMatchObject({ total: 0, groups: [] });
    });

    it('puts an admin synonym’s promoted result first', async () => {
        await seedCollege();
        await SearchSynonym.create({
            term: 'dtu',
            synonyms: ['delhi technological university'],
            promotedEntityType: 'college',
            promotedLabel: 'Delhi Technological University — official page',
            promotedUrl: '/colleges/delhi-technological-university',
            status: 'active',
        });

        const response = await globalSearch('dtu');

        expect(response.groups[0]?.label).toBe('Suggested');
        expect(response.groups[0]?.hits[0]).toMatchObject({
            promoted: true,
            badge: 'Suggested',
            url: '/colleges/delhi-technological-university',
        });
    });

    it('actually searches admin synonym alternatives and deduplicates an exact hit', async () => {
        await seedCollege({ shortName: 'DTU' });
        await SearchSynonym.create({
            term: 'engineering-campus',
            synonyms: ['Delhi Technological University', 'DTU'],
            status: 'active',
        });
        const response = await globalSearch('engineering-campus', { types: ['college'] });
        expect(response.total).toBe(1);
        expect(response.groups[0]?.hits[0]?.url).toBe('/colleges/delhi-technological-university');
    });

    it('matches published Indian acronyms plus city variants and never draft records', async () => {
        await seedCollege({ name: 'Indian Institute of Technology Bombay', cityName: 'Mumbai', slug: 'iit-bombay' });
        await seedCollege({ name: 'Indian Institute of Technology Bombay (draft)', cityName: 'Mumbai', slug: 'draft-iit', status: 'draft' });
        const response = await globalSearch('IIT Mumbai', { types: ['college'] });
        expect(response.groups[0]?.hits.map((hit) => hit.url)).toEqual(['/colleges/iit-bombay']);
    });

    it('ignores an inactive synonym rule', async () => {
        await seedCollege();
        await SearchSynonym.create({
            term: 'dtu',
            synonyms: [],
            promotedEntityType: 'college',
            promotedLabel: 'Promoted but disabled',
            promotedUrl: '/colleges/delhi-technological-university',
            status: 'inactive',
        });

        const response = await globalSearch('dtu');

        expect(response.groups.every((group) => group.label !== 'Suggested')).toBe(true);
    });

    it('treats regex metacharacters in the term as literals', async () => {
        await seedCollege();

        expect(await globalSearch('.*')).toMatchObject({ total: 0 });
    });
});

describe('logSearchQuery', () => {
    it('stores only a reviewed educational topic, normalized form and count', async () => {
        await logSearchQuery({ term: '  Delhi ', resultCount: 7, scope: 'search_page' });

        const row = await SearchQuery.findOne({}).lean();
        // The schema trims `term`; `normalizedTerm` is also lowercased.
        expect(row).toMatchObject({
            term: 'Delhi',
            normalizedTerm: 'delhi',
            resultCount: 7,
            zeroResults: false,
            scope: 'search_page',
        });
    });

    it('flags a search that found nothing', async () => {
        await logSearchQuery({ term: 'qqqq', resultCount: 0 });

        expect((await SearchQuery.findOne({}).lean())?.zeroResults).toBe(true);
    });

    it('drops identifiers even when supplied by the caller', async () => {
        await logSearchQuery({ term: 'delhi', resultCount: 1, anonymousId: 'anon-9' });

        const row = await SearchQuery.findOne({}).lean();
        expect(row?.anonymousId).toBeUndefined();
        expect(row?.user).toBeUndefined();
    });

    it('never throws when the write fails', async () => {
        // Long user input is reduced to a fixed anonymous category.
        await expect(
            logSearchQuery({ term: 'x'.repeat(500), resultCount: 1 }),
        ).resolves.toBeUndefined();
    });
});

describe('autocomplete reporting', () => {
    it('keeps completed searches anonymous and skips legacy and malformed events', async () => {
        const search = {
            name: 'search', anonymousId: 'anon-7', userId: String(new Types.ObjectId()),
            properties: { term: ' Delhi ', results: 2, scope: 'autocomplete' },
        };
        await recordAutocompleteQueries([
            search,
            { name: 'search_zero_results', properties: { term: 'xyz', results: 0, scope: 'autocomplete' } },
            { name: 'search', properties: { term: 'legacy', results: 1 } },
            { ...search, properties: { ...search.properties, results: -1 } },
            { ...search, properties: { ...search.properties, results: 0 } },
            { ...search, properties: { ...search.properties, term: { invalid: true } } },
        ]);
        const rows = await SearchQuery.find().sort({ normalizedTerm: 1 }).lean();
        expect(rows).toHaveLength(2);
        expect(rows[0]).toMatchObject({
            term: 'Delhi', normalizedTerm: 'delhi', resultCount: 2, zeroResults: false,
            scope: 'autocomplete',
        });
        expect(rows[0]?.user).toBeUndefined();
        expect(rows[0]?.anonymousId).toBeUndefined();
        expect(rows[1]).toMatchObject({ term: 'Other search', zeroResults: true, resultCount: 0 });
    });
});
