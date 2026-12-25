import type { Metadata } from 'next';
import { ResourceListing } from '@/components/resources/resource-listing';
import { buildMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = buildMetadata({
    title: 'Admission Webinars — Published Sessions & Recordings',
    description:
        'Explore published webinars on course selection, exams, counselling and education finance. Check the scheduled time and recording availability.',
    path: '/webinars',
});

export default async function WebinarsPage({
    searchParams,
}: {
    searchParams: Promise<{ q?: string; page?: string }>;
}) {
    const params = await searchParams;
    return (
        <ResourceListing
            type="webinar"
            basePath="/webinars"
            eyebrow="Sessions and recordings"
            title="Webinars"
            description="Browse published sessions on counselling, course selection and finance. Confirm dates and recording availability."
            searchParams={params}
        />
    );
}
