import type { Metadata } from 'next';
import { PageHeader } from '@/components/shared/page-header';
import { CounsellorDirectory } from '@/components/counselling/counsellor-directory';
import { toCounsellorSummary } from '@/lib/counselling/public-profile';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import { getCounsellorDirectory } from '@/services/counselling-public.service';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildItemListJsonLd } from '@/lib/seo/json-ld';

export const metadata: Metadata = buildMetadata({
    title: 'Our Counsellors — Admission & Career Experts',
    description:
        'Browse published Admission Sathi counsellor profiles, recorded specialisations and languages. Request a preferred session time for staff confirmation.',
    path: '/counsellors',
});

export default async function CounsellorsPage() {
    const {counsellors,unavailable}=await withHealthyReads(getCounsellorDirectory)
        .then(counsellors=>({counsellors,unavailable:false})).catch(error=>{
            if(!(error instanceof UncacheableRead))throw error;
            return {counsellors:error.getFallback() as Awaited<ReturnType<typeof getCounsellorDirectory>>,unavailable:true};
        });
    const profiles=counsellors.map(toCounsellorSummary);

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Counsellors', href: '/counsellors' },
                    ]),
                    buildItemListJsonLd(
                        counsellors.map((c) => ({ name: c.name, url: `/counsellors/${c.slug}` })),
                        'Admission Sathi counsellors',
                    ),
                ]}
            />

            <PageHeader
                eyebrow="Counselling team"
                title="Our counsellors"
                description="Review the recorded specialisations, languages and profile details. A preferred time is a request, not a reservation or confirmed appointment."
                breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Counsellors' }]}
            />

            <div className="shell py-6">
                <CounsellorDirectory profiles={profiles} unavailable={unavailable}/>
            </div>
        </>
    );
}
