import '@/db/load-script-env';
import { writeFileSync } from 'node:fs';
import { COURSE_LEVELS, OWNERSHIP_TYPES } from '@/config/constants';
import type { Directory, DirectoryView } from '@/config/directory-views';
import { PUBLIC_COLLEGE_FILTER } from '@/config/demo-catalog';

// Only the deployment's own public links are eligible. Never read searches,
// analytics, draft records, or user profiles to generate the routing table.
async function collect(): Promise<DirectoryView[]> {
    if (process.env.ADMISSIONSATHI_OFFLINE_BUILD === '1') {
        if (process.env.VERCEL_ENV === 'production') throw new Error('Offline catalog generation is not allowed for a production deployment');
        return [];
    }
    if (!process.env.MONGODB_URI) {
        if (process.env.VERCEL_ENV === 'production') throw new Error('A catalog database is required for production');
        return [];
    }
    const { connectToDatabase, disconnectFromDatabase } = await import('@/db/connect');
    const { College } = await import('@/db/models/college.model');
    const { Course, CourseCategory } = await import('@/db/models/course.model');
    const { City, State } = await import('@/db/models/geo.model');
    const { Exam } = await import('@/db/models/exam.model');
    const { Article } = await import('@/db/models/content.model');
    await connectToDatabase();
    try {
        const published = { status: 'published', isDeleted: { $ne: true } };
        const active = { ...published, status: 'active' };
        const [colleges, courses, exams, states, cities, categories, articles] = await Promise.all([
            College.find({ ...published, ...PUBLIC_COLLEGE_FILTER }).select('state city categories courses examsAccepted').lean(),
            Course.find(published).select('slug name shortName').lean(),
            Exam.find(published).select('slug').lean(),
            State.find(active).select('slug isFeatured').sort({ displayOrder: 1, name: 1 }).lean(),
            City.find(active).select('slug').lean(),
            CourseCategory.find(active).select('slug').sort({ displayOrder: 1 }).lean(),
            Article.find(published).select('tags category').lean(),
        ]);
        const views: DirectoryView[] = [];
        function single(area: Directory, key: string, values: string[]) {
            for (const value of new Set(values)) {
                if (value && value.length <= 100 && !/[\r\n]/.test(value)) views.push({ area, query: { [key]: value } });
            }
        }
        single('courses', 'q', courses.map(row => row.shortName || row.name));
        single('courses', 'level', [...COURSE_LEVELS]);
        single('articles', 'category', articles.map(row => row.category));
        single('articles', 'tag', articles.flatMap(row => row.tags ?? []));
        single('colleges', 'ownership', [...OWNERSHIP_TYPES]);
        for (const [key, rows] of Object.entries({ category: categories, state: states, course: courses, exam: exams })) {
            single('colleges', key, rows.map(row => row.slug));
        }
        for (const [area, count] of Object.entries({ courses: courses.length, articles: articles.length, colleges: colleges.length })) {
            for (let page = 2; page <= Math.ceil(count / 12) && page <= 20; page++) single(area as Directory, 'page', [String(page)]);
        }

        type Row = { _id: unknown; slug: string };
        function pairs(first: string, primary: Row[], second: string, secondary: Row[], matches: Set<string>) {
            for (const left of primary) {
                const empty: string[] = [];
                for (const right of secondary) {
                    if (matches.has(left._id + '/' + right._id)) {
                        views.push({ area: 'colleges', query: { [first]: left.slug, [second]: right.slug } });
                    } else {
                        empty.push(right.slug);
                    }
                }
                // No cards or pagination links differ on these pages. The filter
                // controls read the actual selection from the browser URL.
                if (empty.length) views.push({
                    area: 'colleges', query: { [first]: left.slug, [second]: empty[0] },
                    emptyValues: { key: second, values: empty },
                });
            }
        }
        const featured = states.filter(row => row.isFeatured).slice(0, 12);
        pairs('course', courses, 'state', featured, new Set(colleges.flatMap(c => (c.courses ?? []).map(id => id + '/' + c.state))));
        pairs('exam', exams, 'state', featured, new Set(colleges.flatMap(c => (c.examsAccepted ?? []).map(id => id + '/' + c.state))));
        pairs('city', cities, 'category', categories.slice(0, 8), new Set(colleges.flatMap(c => (c.categories ?? []).map(id => c.city + '/' + id))));
        // Keep space for framework and live routes. Overflow goes to the normal live listing.
        return views.slice(0, 600);
    } finally {
        await disconnectFromDatabase();
    }
}

collect().then(views => writeFileSync('.directory-views.json', JSON.stringify(views)));
