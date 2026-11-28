import type { ReactNode } from 'react';

/** Pre-render a small published cohort; other valid slugs render and cache on demand. */
export default function CourseLayout({ children }: { children: ReactNode }) {
    return children;
}
