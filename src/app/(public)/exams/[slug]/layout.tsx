import type { ReactNode } from 'react';

export default function ExamLayout({ children }: { children: ReactNode }) {
    return children;
}

export const dynamicParams = false;
export async function generateStaticParams() {
    const { publishedParams } = await import('@/services/static-catalog');
    return publishedParams('exam');
}
