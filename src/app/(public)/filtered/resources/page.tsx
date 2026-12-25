import type { Metadata } from 'next';
import { ResourceListing } from '@/components/resources/resource-listing';
import { buildMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = buildMetadata({
    title: 'Study Resources — Papers, Mock Tests, Guides & Webinars',
    description:
        'Previous-year question papers, mock tests, e-books, webinars, admission calendars and state counselling guides; check the listed access requirements and terms.',
    path: '/resources',
});

export default async function ResourcesPage({
    searchParams,
}: {
    searchParams: Promise<{ q?: string; type?: string; year?: string; page?: string }>;
}) {
    const params = await searchParams;
    return (
        <ResourceListing
            basePath="/resources"
            title="Study resources"
            description="Browse published papers, mock tests, guides, e-books and webinars. Access requirements vary by resource."
            searchParams={params}
        />
    );
}
