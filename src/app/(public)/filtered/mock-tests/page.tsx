import type { Metadata } from 'next';
import { ResourceListing } from '@/components/resources/resource-listing';
import { buildMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = buildMetadata({
    title: 'Mock Tests — Entrance Exam Practice',
    description:
        'Explore published practice tests for entrance exams. Confirm test duration, access terms and the current official examination pattern.',
    path: '/mock-tests',
});

export default async function MockTestsPage({
    searchParams,
}: {
    searchParams: Promise<{ q?: string; year?: string; page?: string }>;
}) {
    const params = await searchParams;
    return (
        <ResourceListing
            type="mock_test"
            basePath="/mock-tests"
            eyebrow="Exam preparation"
            title="Mock tests"
            description="Browse published practice tests; check their duration, question count and access terms, and compare with the official exam pattern."
            searchParams={params}
        />
    );
}
