import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { LinkTileGrid, SectionCard } from '@/components/shared/content-blocks';
import { EmptyState } from '@/components/ui/primitives';
import { listStates } from '@/db/repositories/geo.repository';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';
import { reviewedStateCounsellingRoutes } from '@/lib/counselling-authorities';

export const metadata: Metadata = buildMetadata({
    title: 'Counselling by State | Reviewed Official Routes & College Directory',
    description:
        'Browse state college directories and selected source-reviewed counselling authorities. Confirm current programme and quota rules directly with the issuer.',
    path: '/counselling/state',
});

export default async function CounsellingByStateIndexPage() {
    const states = await listStates({ limit: 40 });

    const byRegion = states.reduce<Record<string, typeof states>>((acc, state) => {
        const region = state.region ?? 'Other';
        acc[region] = [...(acc[region] ?? []), state];
        return acc;
    }, {});

    return (
        <>
            <JsonLd
                data={buildBreadcrumbJsonLd([
                    { label: 'Home', href: '/' },
                    { label: 'Counselling', href: '/counselling' },
                    { label: 'By state', href: '/counselling/state' },
                ])}
            />

            <PageHeader
                eyebrow="Directory"
                title="Counselling by state"
                description="Counselling authorities differ by programme, seat type and academic cycle. Explore states and selected verified official routes without assuming a single state-wide process."
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Counselling', href: '/counselling' },
                    { label: 'By state' },
                ]}
                actions={
                    <Link
                        href="/counselling-authorities"
                        className="inline-flex h-10 items-center rounded-[10px] bg-orange px-4 text-[13px] font-bold text-white hover:bg-orange-600"
                    >
                        Official authority directory
                    </Link>
                }
            />

            <div className="shell space-y-4 py-6">
                <section className="rounded-panel border border-line bg-white p-4 shadow-card"><h2 className="font-extrabold text-navy-900">Check the official route before applying</h2><p className="mt-1 text-sm text-ink-soft">The state list is a published college-directory index. A verified route label refers to at least one selected counselling route, not every programme in that state.</p><Link href="/counselling-authorities" className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Browse the national and selected state authority guide</Link></section>
                {states.length === 0 ? (
                    <EmptyState icon="Map" title="No states published yet" />
                ) : (
                    Object.entries(byRegion).map(([region, group]) => (
                        <SectionCard key={region} title={`${region} India`} icon="Map">
                            <LinkTileGrid
                                columns={4}
                                items={group.map((state) => ({
                                    label: state.name,
                                    href: `/counselling/state/${state.slug}`,
                                    meta: reviewedStateCounsellingRoutes(state.slug).length > 0 ? 'Reviewed route available' : undefined,
                                }))}
                            />
                        </SectionCard>
                    ))
                )}
            </div>
        </>
    );
}
