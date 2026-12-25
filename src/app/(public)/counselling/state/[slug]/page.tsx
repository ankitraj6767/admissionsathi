import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import { CtaBanner, LinkTileGrid, SectionCard } from '@/components/shared/content-blocks';
import { EmptyState } from '@/components/ui/primitives';
import { listCities } from '@/db/repositories/geo.repository';
import { getFeaturedStateLinks, readStateBySlug } from '@/services/geo.service';
import { toPlain } from '@/db/repositories/base.repository';
import { listRankedCollegeLinks } from '@/db/repositories/college.repository';
import { cached, CACHE_TAGS, CACHE_TTL } from '@/lib/cache';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';
import { reviewedStateCounsellingRoutes } from '@/lib/counselling-authorities';
import { OfficialRouteCard } from '@/components/counselling-authorities/official-route-card';
import { COUNSELLING_CHECKLIST } from '@/config/counselling-authorities';

// Only resolved state IDs reach the cache, so arbitrary URLs cannot add keys.
const getStateDirectory = cached(async (stateId: string) => {
    const [colleges, cities] = await Promise.all([
        listRankedCollegeLinks({ stateId }, 6),
        listCities({ stateId, limit: 16 }),
    ]);
    return toPlain({ colleges, cities });
}, ['state-counselling-directory'], {
    tags: [CACHE_TAGS.colleges, CACHE_TAGS.geo],
    revalidate: CACHE_TTL.medium,
});

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const state = await readStateBySlug(slug);
    if (!state) {
        return buildMetadata({ title: 'State not found', path: `/counselling/state/${slug}`, noIndex: true });
    }
    return buildMetadata({
        title: `${state.name} Admission Counselling | Official Routes & College Directory`,
        description: `Explore reviewed counselling routes where available, official programme checks and published college listings in ${state.name}.`,
        path: `/counselling/state/${state.slug}`,
    });
}

export default async function CounsellingByStatePage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const state = await readStateBySlug(slug);
    if (!state) notFound();

    const stateId = String(state._id);
    const [{ colleges, cities }, otherStates] = await Promise.all([
        getStateDirectory(stateId),
        getFeaturedStateLinks(),
    ]);

    const routes = reviewedStateCounsellingRoutes(state.slug);
    const bookingHref = `/book-counselling?type=college&state=${state.slug}`;

    return (
        <>
            <JsonLd
                data={buildBreadcrumbJsonLd([
                    { label: 'Home', href: '/' },
                    { label: 'Counselling', href: '/counselling' },
                    { label: state.name, href: `/counselling/state/${state.slug}` },
                ])}
            />

            <PageHeader
                eyebrow="Counselling by state"
                title={`${state.name} admission counselling`}
                description={`Find selected source-reviewed routes for ${state.name} and explore published colleges. Rules differ by programme, seat type and academic cycle.`}
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Counselling', href: '/counselling' },
                    { label: state.name },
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
                <SectionCard title="Official counselling routes" icon="Landmark">
                    <p className="text-sm leading-relaxed text-ink-soft">An authority can differ by programme, seat type and year. We show only selected source-reviewed routes, not an automatic state authority or a live application status.</p>
                    {routes.length ? (
                        <div className="mt-4 grid gap-3 lg:grid-cols-2">{routes.map(route => <OfficialRouteCard key={route.id} route={route} />)}</div>
                    ) : <p className="mt-3 rounded-xl border border-line bg-muted/30 p-3 text-sm text-ink-soft">We have not verified a state-specific route for this state in this directory. Confirm the designated authority with the official institution and programme notices.</p>}
                    <Link href="/counselling-authorities" className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Browse national and selected state authorities</Link>
                </SectionCard>
                <SectionCard title="Before you register or fill choices" icon="FileText">
                    <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink-soft">{COUNSELLING_CHECKLIST.map(step => <li key={step}>{step}</li>)}</ol>
                </SectionCard>

                <SectionCard
                    title={`Selected published colleges in ${state.name}`}
                    icon="Building2"
                    actions={
                        <Link href={`/colleges/state/${state.slug}`} className="link-more whitespace-nowrap">
                            Browse colleges
                        </Link>
                    }
                >
                    {colleges.length === 0 ? (
                        <EmptyState icon="Building2" title="No colleges published for this state yet" />
                    ) : (
                        <LinkTileGrid
                            items={colleges.map((college) => ({
                                label: college.name,
                                href: `/colleges/${college.slug}`,
                                description: [college.cityName, college.ownership].filter(Boolean).join(' · '),
                            }))}
                        />
                    )}
                </SectionCard>

                {cities.length > 0 ? (
                    <SectionCard title={`Selected listed cities in ${state.name}`} icon="MapPin">
                        <div className="flex flex-wrap gap-1.5">
                            {cities.map((city) => (
                                <Link key={String(city._id)} href={`/colleges/city/${city.slug}`} className="chip">
                                    {city.name}
                                </Link>
                            ))}
                        </div>
                    </SectionCard>
                ) : null}

                <SectionCard title="Counselling in other states" icon="Map">
                    <div className="flex flex-wrap gap-1.5">
                        {otherStates
                            .filter((entry) => entry.slug !== state.slug)
                            .map((entry) => (
                                <Link key={entry.id} href={`/counselling/state/${entry.slug}`} className="chip">
                                    {entry.name}
                                </Link>
                            ))}
                    </div>
                </SectionCard>

                <CtaBanner
                    title="Explore independent admissions guidance"
                    description="Admission Sathi guidance is separate from official seat allocation. Confirm all current programme requirements and deadlines with the issuer."
                    ctaLabel="View counselling guidance options"
                    ctaUrl={bookingHref}
                />
            </div>
        </>
    );
}

export const dynamicParams = false;
export async function generateStaticParams() {
    const { publishedParams } = await import('@/services/static-catalog');
    return publishedParams('state');
}
