import type { ReactNode } from 'react';
import { listCourseSitemapSlugs } from '@/db/repositories/course.repository';

export const revalidate = 1800;

/** Pre-render a small published cohort; other valid slugs render and cache on demand. */
export async function generateStaticParams() {
    const courses = await listCourseSitemapSlugs(12);
    return courses.map(({ slug }) => ({ slug }));
}

export default function CourseLayout({ children }: { children: ReactNode }) {
    return children;
}
