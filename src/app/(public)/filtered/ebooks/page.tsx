import type { Metadata } from 'next';
import { ResourceListing } from '@/components/resources/resource-listing';
import { buildMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = buildMetadata({
    title: 'E-Books — Admission & Exam Preparation Guides',
    description:
        'Downloadable e-books on entrance exam preparation, counselling processes, course selection and education finance.',
    path: '/ebooks',
});

export default async function EbooksPage({
    searchParams,
}: {
    searchParams: Promise<{ q?: string; page?: string }>;
}) {
    const params = await searchParams;
    return (
        <ResourceListing
            type="ebook"
            basePath="/ebooks"
            eyebrow="Downloads"
            title="E-books"
            description="Browse published e-books and check download availability and access terms."
            searchParams={params}
        />
    );
}
