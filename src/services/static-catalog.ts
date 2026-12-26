import 'server-only';
import { connectToDatabase } from '@/db/connect';
import { Predictor } from '@/db/models/predictor.model';
import { LoanProvider, Scholarship } from '@/db/models/finance.model';
import { StaticPage, RESERVED_PAGE_SLUGS } from '@/db/models/site.model';
import { College } from '@/db/models/college.model';
import { Course, CourseCategory } from '@/db/models/course.model';
import { Exam } from '@/db/models/exam.model';
import { CAT_2026_SAMPLE_PAPER } from '@/config/cat-2026-sample-paper';
import { Article, Resource } from '@/db/models/content.model';
import { State, City } from '@/db/models/geo.model';
import { publicCitySlugsStrict } from '@/db/repositories/geo.repository';

// Sitemaps omit noIndex records. Those pages still have to work by URL.
// Query the published set directly, without a listing limit or outage fallback.
const models = {
    college: College, course: Course, category: CourseCategory, resource: Resource,
    exam: Exam, article: Article, state: State, city: City, predictor: Predictor,
    scholarship: Scholarship, provider: LoanProvider, page: StaticPage,
};

export async function publishedParams(kind: keyof typeof models, resourceType?: string) {
    if (!process.env.MONGODB_URI && !process.env.VERCEL) return [];
    await connectToDatabase();
    if (kind === 'city') return (await publicCitySlugsStrict()).map(row => ({ slug: row.slug }));
    const status = kind === 'state' || kind === 'category' ? 'active' : 'published';
    const rows = await models[kind].collection.find<{ slug: string; slugHistory?: { slug: string }[] }>(
        {
            status,
            isDeleted: { $ne: true },
            ...(kind === 'resource' && { $nor: [{ ...CAT_2026_SAMPLE_PAPER }] }),
            ...(resourceType && { type: resourceType }),
        },
        { projection: { slug: 1, ...((kind === 'college' || kind === 'page') && { 'slugHistory.slug': 1 }) } },
    ).toArray();
    const slugs = new Set(rows.map(row => row.slug));
    for (const row of rows) {
        for (const old of row.slugHistory ?? []) slugs.add(old.slug);
    }
    if (kind === 'page') {
        for (const reserved of RESERVED_PAGE_SLUGS) slugs.delete(reserved);
    }
    return Array.from(slugs, slug => ({ slug }));
}
