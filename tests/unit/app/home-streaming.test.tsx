import { PassThrough } from 'node:stream';
import type { ReactNode } from 'react';
import { renderToPipeableStream } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    sections: vi.fn(), catalog: vi.fn(), feed: vi.fn(), geo: vi.fn(),
    mini: vi.fn(), form: vi.fn(),
}));
vi.mock('@/services/homepage.service', () => ({
    getHomepageSections: mocks.sections,
    getSection: (sections: Record<string, unknown>, key: string) => sections[key] ?? { key, isEnabled: false, config: {} },
}));
vi.mock('@/services/public-layout.service', () => ({ getLayoutSettings: async () => ({}) }));
vi.mock('@/services/home-data.service', () => ({
    getHomeCatalog: mocks.catalog, getHomeFeed: mocks.feed, getHomeDirectoryGeo: mocks.geo,
}));
vi.mock('@/services/course-options.service', () => ({ getLeadFormOptions: mocks.form }));
vi.mock('@/services/mini-college.service', () => ({ getHomepageMiniColleges: mocks.mini }));
vi.mock('@/components/homepage/hero-section', () => ({
    HeroSection: ({ formContent }: { formContent?: ReactNode }) => <section><h1>College search</h1>{formContent}</section>,
}));
vi.mock('@/components/forms/counselling-form', () => ({
    CounsellingForm: ({ title }: { title: string }) => <form>{title}</form>,
}));
vi.mock('@/components/homepage/student-reviews-section', () => ({ StudentReviewsSection: () => <section>Published student reviews</section> }));
vi.mock('@/lib/seo/json-ld', () => ({
    JsonLd: () => null, buildWebsiteJsonLd: () => ({}), buildOrganizationJsonLd: () => ({}), buildFaqJsonLd: () => ({}),
}));
import HomePage from '@/app/(public)/page';

const emptyCatalog = { categories: [], predictors: [], collegeRows: [], scholarshipRows: [], counsellorRows: [], faqRows: [] };
const emptyFeed = { updates: [], dateRows: [], articleRows: [], reviewData: { reviews: [], aggregate: { average: 0, count: 0 } } };
function gate<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((done) => { resolve = done; });
    return { promise, resolve };
}

beforeEach(() => {
    vi.resetAllMocks();
    mocks.catalog.mockResolvedValue(emptyCatalog);
    mocks.feed.mockResolvedValue(emptyFeed);
    mocks.form.mockResolvedValue({ courses: [], states: [] });
});

describe('homepage stream boundaries', () => {
    it('emits discovery hero before delayed form and lower catalogue/feed readers resolve', async () => {
        const catalog = gate<typeof emptyCatalog>();
        const feed = gate<typeof emptyFeed>();
        const options = gate<{ courses: []; states: [] }>();
        mocks.sections.mockResolvedValue({
            hero: { isEnabled: true, config: { form: { title: 'Request guidance', submitLabel: 'Request', showState: false } } },
            student_reviews: { isEnabled: true, config: { limit: 4, minRating: 3, showAggregate: false } },
        });
        mocks.catalog.mockReturnValue(catalog.promise);
        mocks.feed.mockReturnValue(feed.promise);
        mocks.form.mockReturnValue(options.promise);

        const page = await HomePage();
        expect(mocks.form).toHaveBeenCalledExactlyOnceWith({ includeStates: false });
        expect(mocks.feed).toHaveBeenCalledWith(expect.objectContaining({ reviews: { limit: 4, minRating: 3, showAggregate: false } }));
        const stream = new PassThrough();
        let html = '';
        stream.on('data', (chunk) => { html += chunk.toString(); });
        const done = new Promise<void>((resolve, reject) => {
            stream.on('end', resolve);
            stream.on('error', reject);
        });
        const renderer = renderToPipeableStream(<html><body>{page}</body></html>, {
            bootstrapScripts: ['/test-bootstrap.js'],
            onShellReady() { renderer.pipe(stream); },
            onShellError(error) { stream.destroy(error as Error); },
            onError(error) { stream.destroy(error as Error); },
        });
        try {
            await vi.waitFor(() => expect(html).toContain('College search'), { timeout: 5000 });
            expect(html).toContain('Loading counselling request form');
            expect(html).toContain('Loading more admission resources');
            expect(html).not.toContain('Published student reviews');
        } finally {
            catalog.resolve(emptyCatalog);
            feed.resolve(emptyFeed);
            options.resolve({ courses: [], states: [] });
        }
        await done;
        expect(html).toContain('Request guidance');
        expect(html).toContain('Published student reviews');
    });

    it.each([true, false])('shows independent official predictor shortcuts exactly when the section is enabled (%s)', async (isEnabled) => {
        mocks.sections.mockResolvedValue({
            hero: { isEnabled: true, config: {} },
            college_predictor: { isEnabled, config: { limit: 4, predictorSlugs: [], moreCardLabel: 'More', moreCardCtaLabel: 'View all' } },
        });
        const page = await HomePage();
        const output = new PassThrough();
        let html = '';
        output.on('data', chunk => { html += chunk.toString(); });
        await new Promise<void>((resolve, reject) => {
            output.on('end', resolve);
            output.on('error', reject);
            const renderer = renderToPipeableStream(<html><body>{page}</body></html>, {
                onAllReady() { renderer.pipe(output); },
                onShellError(error) { reject(error); },
                onError(error) { reject(error); },
            });
        });
        expect(html.includes('href="/rank-evidence"')).toBe(isEnabled);
        expect(html.includes('href="/neet-ug-score-evidence"')).toBe(isEnabled);
        expect(html.includes('href="/historical-admission-ranks"')).toBe(isEnabled);
        expect(mocks.catalog).toHaveBeenCalledWith(expect.objectContaining({predictors:isEnabled ? {homepageOnly:true,limit:4,slugs:undefined} : null}));
    });

    it('does not request hidden form, mini comparison, or directory geography data', async () => {
        mocks.sections.mockResolvedValue({ hero: { isEnabled: true, config: {} } });
        await HomePage();
        expect(mocks.form).not.toHaveBeenCalled();
        expect(mocks.mini).not.toHaveBeenCalled();
        expect(mocks.geo).not.toHaveBeenCalled();
    });
});
