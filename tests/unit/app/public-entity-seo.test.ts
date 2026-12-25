import { describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/auth/session', () => ({ getCurrentActor: async () => null, requireActor: async () => null }));
vi.mock('@/lib/auth/index', () => ({ auth: async () => null }));
const record = { _id: 'fixture', slug: 'fixture', name: 'Fixture', shortName: 'Fixture', title: 'Fixture', examYear: 2026, seo: { noIndex: true, noFollow: true }, publishedAt: 'invalid', updatedAt: new Date('invalid'), publishDate: 'invalid', provider: 'Fixture' };
vi.mock('@/services/exam.service', () => ({ getExamDetail: async () => ({ exam: record }) }));
vi.mock('@/services/course.service', () => ({ getCourseDetail: async () => ({ course: record }) }));
vi.mock('@/services/finance.service', () => ({ getScholarship: async () => ({ scholarship: record }) }));
vi.mock('@/services/college.service', () => ({ getCollegeDetail: async () => ({ college: record }) }));
vi.mock('@/db/repositories/content.repository', () => ({ getArticleBySlug: async () => record, getNewsBySlug: async () => record, listRelatedArticles: async () => [], listTrendingUpdates: async () => [] }));
vi.mock('@/lib/cache', () => ({ cached: (fn: unknown) => fn, CACHE_TAGS: { articles: 'a' }, CACHE_TTL: { medium: 10 } }));
import { generateMetadata as examMetadata } from '@/app/(public)/exams/[slug]/page';
import { generateMetadata as examSectionMetadata } from '@/app/(public)/exams/[slug]/[section]/page';
import { generateMetadata as courseMetadata } from '@/app/(public)/courses/[slug]/page';
import { generateMetadata as scholarshipMetadata } from '@/app/(public)/scholarships/[slug]/page';
import { generateMetadata as articleMetadata } from '@/app/(public)/articles/[slug]/page';
import { generateMetadata as newsMetadata } from '@/app/(public)/news/[slug]/page';
import { generateMetadata as collegeMetadata } from '@/app/(public)/colleges/[slug]/layout';
describe('public entity metadata directives', () => {
    it('honors saved index directives on every entity and exam section, and never throws for invalid article/news dates', async () => {
        const params = { params: Promise.resolve({ slug: 'fixture' }) };
        for (const generate of [examMetadata, courseMetadata, scholarshipMetadata, articleMetadata, newsMetadata, collegeMetadata]) {
            const metadata = await generate(params);
            expect(metadata.robots).toMatchObject({ index: false, follow: false });
        }
        const section = await examSectionMetadata({ params: Promise.resolve({ slug: 'old-alias', section: 'dates' }) });
        expect(section.robots).toMatchObject({ index: false, follow: false });
        expect(section.alternates?.canonical).toBe('/exams/fixture/dates');
        expect((await newsMetadata(params)).alternates?.canonical).toBe('/news/fixture');
    });
});
