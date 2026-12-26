import { hasOfficialReferenceMarker, resourceAccess, resourceAccessLabel, validResourceSlug } from '@/lib/resource-access';
import { getOfficialResourceReference } from '@/lib/official-resource-reference';
import { EXAM_RESOURCE_AVAILABILITY, EXAM_RESOURCE_KINDS, OFFICIAL_EXAM_RESOURCES, examResourceEdition } from '@/config/official-exam-resources';
import { officialExamResourceHref } from '@/lib/official-exam-resource-links';
import { SafeLink } from '@/components/shared/safe-link';
import { ResourceAssetActions, ResourceContent } from './resource-content';
import { structuredDate } from '@/lib/seo/evidence';
import { connection } from 'next/server';
import { cached, CACHE_TAGS, CACHE_TTL } from '@/lib/cache';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import { CtaBanner, KeyValueGrid, SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { listResourceLinks } from '@/db/repositories/content.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { RESOURCE_TYPE_META, resourceDetailPath, resourceListingPath } from './resource-listing';
import { formatDate } from '@/lib/utils';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';
import type { ResourceType } from '@/config/constants';

import { readLiveResource } from '@/lib/resource-access-read';
const getResourceLinks = cached(
    async (type: string) => toPlain(await listResourceLinks(type)),
    ['resource-sidebar-links'],
    { tags: [CACHE_TAGS.resources], revalidate: CACHE_TTL.medium },
);

/** Shared detail view for every resource type. */
export async function ResourceDetail({ slug, basePath }: { slug: string; basePath: string }) {
    // Access flags can change in admin. Never prerender or reuse a public material body after that change.
    await connection();
    const read = await readLiveResource(slug);
    if (read.status === 'unavailable') return <>
        <PageHeader title="Resource temporarily unavailable" eyebrow="Resource catalogue" description="The current material and access terms could not be checked. Try again later or explore official resources."/>
        <div className="shell py-6"><Link href="/official-exam-resources" className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-navy-700">Explore official exam resources</Link></div>
    </>;
    const resource = read.resource;
    if (!resource || (basePath !== '/resources' && resourceDetailPath(resource.type,resource.slug) !== basePath + '/' + slug)) notFound();

    const meta = Object.hasOwn(RESOURCE_TYPE_META, resource.type) ? RESOURCE_TYPE_META[resource.type as ResourceType] : undefined;
    const related = (await getResourceLinks(resource.type)).filter((item) => item.slug !== resource.slug);
    const access = resourceAccess(resource);
    const official = getOfficialResourceReference(resource);
    const reviewedExamSource = official && OFFICIAL_EXAM_RESOURCES.find(row=>row.id===official.sourceId && row.exam===official.examSlug && row.url===official.externalUrl);
    const hasReferenceMarker = hasOfficialReferenceMarker(resource);
    const detailPath = resourceDetailPath(resource.type, resource.slug);
    const listingPath = meta && !['article','news'].includes(resource.type) ? resourceListingPath(resource.type as ResourceType) : '/resources';
    const listingLabel = listingPath === '/resources' ? 'Resources' : meta?.plural ?? 'Resources';
    const published = structuredDate(resource.publishedAt);
    const accessPath = '/resource-access/' + resource.slug;
    const hasAccessPath = access === 'login' && validResourceSlug(resource.slug);
    const positive = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value > 0;


    return (
        <>
            <JsonLd
                data={buildBreadcrumbJsonLd([
                    { label: 'Home', href: '/' },
                    { label: listingLabel, href: listingPath },
                    { label: resource.title, href: detailPath },
                ])}
            />

            <PageHeader
                eyebrow={official ? 'Official issuer reference' : meta?.label ?? 'Resource'}
                title={resource.title}
                description={resource.description}
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: listingLabel, href: listingPath },
                    { label: resource.title },
                ]}
                actions={official ? <SafeLink href={official.externalUrl} className="min-h-11 rounded-xl bg-navy px-4 text-sm font-bold text-white">Open official issuer source</SafeLink> : access === 'public' ? <ResourceAssetActions resource={resource}/> : hasAccessPath ?
                    <Link href={accessPath} className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 text-sm font-bold text-white">Access free resource (sign-in required)</Link> : undefined}
            />

            <div className="shell py-6">
                <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
                    <div className="min-w-0 space-y-4">
                        {official ? <SectionCard title="Official source details" icon="BookOpen">
                            <div className="mb-4 flex flex-wrap gap-2">
                                <Badge tone="neutral">Issuer reference only</Badge>
                                <Badge tone="neutral">{EXAM_RESOURCE_AVAILABILITY[official.availability]}</Badge>
                            </div>
                            <KeyValueGrid columns={2} items={[
                                {label:'Issuing organisation',value:official.issuer},
                                {label:'Exam',value:official.relatedExamName},
                                {label:'Material type',value:EXAM_RESOURCE_KINDS[official.resourceKind]},
                                {label:'Recorded period',value:official.periodLabel},
                                {label:'Source checked',value:official.reviewedOn},
                                {label:'Scope',value:official.scope},
                            ]}/>
                            <p className="mt-4 rounded-xl border border-line bg-muted/50 p-3 text-sm leading-relaxed text-ink-soft">This is a metadata-only link to the issuing organisation. No local material, mock attempt or download is provided. The reference was reviewed on the recorded date; current access, cost, completeness and sign-in requirements are not verified. Check the issuer&apos;s own terms and the relevant exam cycle.</p>
                            <div className="mt-4 flex flex-wrap items-center gap-2">
                                <SafeLink href={official.externalUrl} className="min-h-11 rounded-xl bg-navy-50 px-4 text-sm font-bold text-navy-700">Visit issuer source</SafeLink>
                                {reviewedExamSource&&<Link href={officialExamResourceHref({exam:reviewedExamSource.exam,kind:reviewedExamSource.kind,edition:examResourceEdition(reviewedExamSource)})} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Explore related reviewed exam sources</Link>}
                            </div>
                        </SectionCard> : <SectionCard title="Details" icon={meta?.icon ?? 'FileText'}>
                            <KeyValueGrid
                                columns={4}
                                items={[
                                    { label: 'Type', value: meta?.label ?? resource.type },
                                    { label: 'Exam', value: resource.relatedExamName || 'Not recorded' },
                                    { label: 'Year', value: positive(resource.year) ? resource.year : 'Not recorded' },
                                    { label: 'Published', value: published ? formatDate(published) : 'Not recorded' },
                                    { label: 'Questions', value: positive(resource.questionCount) ? resource.questionCount : 'Not recorded' },
                                    { label: 'Duration', value: positive(resource.durationMinutes) ? `${resource.durationMinutes} min` : 'Not recorded' },
                                    { label: 'Difficulty', value: resource.difficulty || 'Not recorded' },
                                    { label: 'Access', value: resourceAccessLabel(resource) },
                                ]}
                            />
                            <div className="mt-3 flex flex-wrap gap-1.5">
                                {access === 'public' || access === 'login' ? <Badge tone="green">Free</Badge> : access === 'paid' ? <Badge tone="orange">Paid</Badge> : <Badge tone="neutral">Check access terms</Badge>}
                                {!hasReferenceMarker && resource.requiresLogin === true ? <Badge tone="neutral">Login required</Badge> : null}
                                {!hasReferenceMarker && positive(resource.fileSizeKb) ? <Badge tone="neutral">{resource.fileSizeKb} KB</Badge> : null}
                            </div>
                        </SectionCard>}

                        {official ? null : access === 'public' ? <ResourceContent resource={resource}/> :
                            <SectionCard title="Resource access" icon="BookOpen">
                                <p className="text-sm leading-relaxed text-ink-soft">{hasAccessPath ?
                                    'This free material requires an active signed-in account. The catalogue summary is public; the material is available on the access page.' :
                                    access === 'paid' ? 'A paid access requirement is recorded. Purchase or entitlement verification is not available here; no payment or access is implied.' :
                                    hasReferenceMarker ? 'The recorded issuer reference could not be verified against the reviewed source. No material or external destination is available through this listing.' : 'The access terms have not been confirmed. The material is not available through this listing.'}</p>
                                {hasAccessPath&&<Link href={accessPath} className="mt-3 inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Continue to resource access</Link>}
                                <Link href="/official-exam-resources" className="mt-3 block min-h-11 py-3 text-sm font-semibold text-navy-700 underline">Explore official exam resources</Link>
                            </SectionCard>}

                        <CtaBanner
                            title="Preparing for this exam?"
                            description="Get a free counselling session to build a study and application plan around your target colleges."
                            ctaLabel="Book free counselling"
                            ctaUrl="/book-counselling"
                        />
                    </div>

                    <aside>
                        {related.length > 0 ? (
                            <SectionCard title={`More ${meta?.plural ?? 'resources'}`} icon={meta?.icon ?? 'FileText'}>
                                <ul className="space-y-2">
                                    {related.slice(0, 6).map((item) => (
                                        <li key={String(item._id)}>
                                            <Link
                                                href={resourceDetailPath(resource.type, item.slug)}
                                                className="flex min-h-11 items-center break-words text-sm font-semibold text-ink hover:text-navy-700 focus-visible:outline focus-visible:outline-2"
                                            >
                                                {item.title}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </SectionCard>
                        ) : null}
                    </aside>
                </div>
            </div>
        </>
    );
}

export async function buildResourceMetadataFor(slug: string, basePath: string) {
    const read = await readLiveResource(slug);
    const resource = read.resource;
    const { buildMetadata } = await import('@/lib/seo/metadata');
    if (!resource || (basePath !== '/resources' && resourceDetailPath(resource.type,resource.slug) !== basePath + '/' + slug)) {
        return buildMetadata({ title: read.status === 'unavailable' ? 'Resource temporarily unavailable' : 'Resource not found', path: `${basePath}/${slug}`, noIndex: true });
    }
    return buildMetadata({
        title: resource.seo?.title ?? resource.title,
        description: resource.seo?.description ?? resource.description,
        path: resourceDetailPath(resource.type, resource.slug),
    });
}
