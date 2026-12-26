import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getHomeCatalog, getHomeFeed } from '@/services/home-data.service';
import { getLeadFormOptions } from '@/services/course-options.service';
import { markReadFailure } from '@/lib/db-read-context';

const mocks = vi.hoisted(() => ({
    entries: new Map<string, string>(),
    read: vi.fn(),
    categories: vi.fn(),
    news: vi.fn(),
    grants: vi.fn(),
    reviews: vi.fn(),
    aggregate: vi.fn(),
    states: vi.fn(),
    people: vi.fn(),
    dates: vi.fn(),
}));
vi.mock('next/cache', () => ({
    unstable_cache: (loader: (...args: unknown[]) => Promise<unknown>, keys: string[], config: unknown) =>
        async (...args: unknown[]) => {
            mocks.read(config);
            const key = JSON.stringify([keys, args]);
            if (!mocks.entries.has(key)) mocks.entries.set(key, JSON.stringify(await loader(...args)));
            return JSON.parse(mocks.entries.get(key)!);
        },
}));
vi.mock('@/services/public-layout.service', () => ({}));
vi.mock('@/db/repositories/course.repository', () => ({
    listPopularCourseOptions: async () => [{ label: 'Course', value: 'course' }],
}));
vi.mock('@/db/repositories/geo.repository', () => ({ listStates: mocks.states }));
vi.mock('@/db/repositories/content.repository', () => ({ listTrendingUpdates: mocks.news, listHelpfulReviewCards: mocks.reviews, aggregateApprovedReviews: mocks.aggregate }));
vi.mock('@/db/repositories/home-card.repository', () => ({
    listHomeCategoryCards: mocks.categories,
    listHomeScholarshipCards: mocks.grants,
    listHomeCounsellorCards: mocks.people,
    listHomeDateCards: mocks.dates,
}));
vi.mock('@/db/repositories/college.repository', () => ({}));
vi.mock('@/db/repositories/exam.repository', () => ({}));
vi.mock('@/db/repositories/counsellor.repository', () => ({}));
vi.mock('@/db/repositories/predictor.repository', () => ({}));

const catalog = {
    categories: { featuredOnly: true, limit: 3 },
    predictors: null, colleges: null, scholarships: null, counsellors: null, faqs: null,
};
const feed = { trending: { limit: 2 }, dates: null, reviews: null, articles: null };

describe('public homepage cache', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.entries.clear();
        mocks.states.mockResolvedValue([{ name: 'State', _id: 123 }]);
        mocks.reviews.mockResolvedValue([]);
        mocks.aggregate.mockResolvedValue({ average: 4, total: 2 });
        mocks.people.mockResolvedValue([]);
    });

    it('reads once per refresh group, skips disabled panels and restores dates on hits', async () => {
        const now = new Date();
        mocks.categories.mockResolvedValue([{ createdAt: now }]);
        mocks.news.mockResolvedValue([{ publishDate: now }]);
        for (let i = 0; i < 2; i++) {
            expect((await getHomeCatalog(catalog)).categories[0]?.createdAt).toEqual(now);
            expect((await getHomeFeed(feed)).updates[0]?.publishDate).toEqual(now);
            expect(await getLeadFormOptions()).toEqual({
                courses: [{ label: 'Course', value: 'course' }],
                states: [{ label: 'State', value: '123' }],
            });
        }
        expect(mocks.read).toHaveBeenCalledTimes(6);
        expect(mocks.read).toHaveBeenCalledWith({
            tags: expect.arrayContaining(['homepage', 'course-categories', 'predictors', 'colleges', 'scholarships', 'counsellors', 'faqs']),
            revalidate: 1800,
        });
        expect(mocks.read).toHaveBeenCalledWith({
            tags: expect.arrayContaining(['homepage', 'trending', 'news', 'exams', 'reviews', 'articles']),
            revalidate: 300,
        });
        expect(mocks.categories).toHaveBeenCalledTimes(1);
        expect(mocks.news).toHaveBeenCalledTimes(1);
        expect(mocks.grants).not.toHaveBeenCalled();
    });

    it('never persists a degraded group and retries on the next read', async () => {
        mocks.categories.mockImplementationOnce(async () => { markReadFailure(); return []; })
            .mockResolvedValueOnce([{ slug: 'recovered' }]);
        expect((await getHomeCatalog(catalog)).categories).toEqual([]);
        expect(mocks.entries.size).toBe(0);
        expect((await getHomeCatalog(catalog)).categories[0]?.slug).toBe('recovered');
    });

    it('rechecks scholarship eligibility across midnight in India without another query', async () => {
        vi.useFakeTimers();
        try {
            vi.setSystemTime(new Date('2027-01-01T18:29:00Z'));
            mocks.grants.mockResolvedValue([{ slug: 'grant', applicationDeadline: new Date('2027-01-01') }]);
            const options = { ...catalog, categories: null, scholarships: { limit: 1 } };
            expect((await getHomeCatalog(options)).scholarshipRows).toHaveLength(1);
            vi.setSystemTime(new Date('2027-01-01T18:30:00Z'));
            expect((await getHomeCatalog(options)).scholarshipRows).toHaveLength(0);
            expect(mocks.grants).toHaveBeenCalledTimes(1);
        } finally {
            vi.useRealTimers();
        }
    });
    it('rechecks cached exam windows on the India day boundary without another read',async()=>{
        vi.useFakeTimers();
        try{
            vi.setSystemTime(new Date('2027-01-01T18:29:59Z'));
            mocks.dates.mockResolvedValue([
                {examShortName:'Other',examYear:2027,event:'Day event',startDate:new Date('2027-01-01')},
                {examShortName:'Other',examYear:2027,event:'Range event',startDate:new Date('2027-01-01'),endDate:new Date('2027-01-02')},
            ]);
            const options={...feed,trending:null,dates:{limit:4,keyDatesOnly:false}};
            expect((await getHomeFeed(options)).dateRows).toHaveLength(2);
            vi.setSystemTime(new Date('2027-01-01T18:30:00Z'));
            expect((await getHomeFeed(options)).dateRows.map(row=>row.event)).toEqual(['Range event']);
            expect(mocks.dates).toHaveBeenCalledTimes(1);
        }finally{vi.useRealTimers();}
    });
    it('avoids all cache/repository reads when groups are disabled, and state reads for a hidden state field', async () => {
        await getHomeCatalog({ categories: null, predictors: null, colleges: null, scholarships: null, counsellors: null, faqs: null });
        await getHomeFeed({ trending: null, dates: null, reviews: null, articles: null });
        expect(mocks.read).not.toHaveBeenCalled();
        expect(await getLeadFormOptions({ includeStates: false })).toEqual({
            courses: [{ label: 'Course', value: 'course' }], states: [],
        });
        expect(mocks.states).not.toHaveBeenCalled();
    });

    it('skips the review aggregate when the admin disables it and loads featured counsellor cards in one read', async () => {
        const noAggregate = await getHomeFeed({ ...feed, trending: null, reviews: { limit: 2, minRating: 3, showAggregate: false } });
        expect(noAggregate.reviewData.aggregate.count).toBe(0);
        expect(mocks.reviews).toHaveBeenCalledExactlyOnceWith(3, 2);
        expect(mocks.aggregate).not.toHaveBeenCalled();
        const withAggregate = await getHomeFeed({ ...feed, trending: null, reviews: { limit: 2, minRating: 3, showAggregate: true } });
        expect(withAggregate.reviewData.aggregate).toEqual({ average: 4, count: 2 });
        expect(mocks.aggregate).toHaveBeenCalledTimes(1);

        await getHomeCatalog({ ...catalog, categories: null, counsellors: { limit: 4 } });
        expect(mocks.people).toHaveBeenCalledExactlyOnceWith(4);
    });

});
