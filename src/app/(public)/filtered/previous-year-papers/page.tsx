import type { Metadata } from 'next';
import { ResourceListing } from '@/components/resources/resource-listing';
import { buildMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = buildMetadata({
    title: 'Previous Year Question Papers — Exam Preparation Resources',
    description:
        'Browse published previous-year question papers and check file access, answer-key availability and exam year.',
    path: '/previous-year-papers',
});

export default async function PreviousYearPapersPage({
    searchParams,
}: {
    searchParams: Promise<{ q?: string; year?: string; page?: string }>;
}) {
    const params = await searchParams;
    return (
        <ResourceListing
            type="previous_year_paper"
            basePath="/previous-year-papers"
            eyebrow="Exam preparation"
            title="Previous year papers"
            description="Find published past papers by topic, exam and year. Check answer-key and download availability for each record."
            searchParams={params}
        />
    );
}
