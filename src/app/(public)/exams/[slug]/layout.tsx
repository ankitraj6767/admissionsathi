import type { ReactNode } from 'react';
import { listExamSitemapSlugs } from '@/db/repositories/exam.repository';

export const revalidate = 900;

/** Pre-render a small published cohort; other valid slugs render and cache on demand. */
export async function generateStaticParams() {
    const exams = await listExamSitemapSlugs(12);
    return exams.map(({ slug }) => ({ slug }));
}

export default function ExamLayout({ children }: { children: ReactNode }) {
    return children;
}
