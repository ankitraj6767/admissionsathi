import type { Metadata } from 'next';
import { cache } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import { CtaBanner, RichText, SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { getNewsBySlug, listTrendingUpdates } from '@/db/repositories/content.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { TRENDING_CATEGORY_LABELS, type TrendingCategory } from '@/config/constants';
import { formatDate } from '@/lib/utils';
import { SafeLink } from '@/components/shared/safe-link';
import { displayHost } from '@/lib/url';
import { publicNewsSource, publicNewsInternalPath } from '@/lib/news-destination';
import { siteConfig } from '@/config/site';
import { isBlankHtml } from '@/lib/html/policy';
import { structuredDate } from '@/lib/seo/evidence';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildArticleJsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';

// Share the public lookup between SEO metadata and the page for this request.
const readNewsBySlug = cache(getNewsBySlug);

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const post = await readNewsBySlug(slug);
    if (!post) return buildMetadata({ title: 'Update not found', path: `/news/${slug}`, noIndex: true });
    return buildMetadata({
        title: post.seo?.title ?? post.title,
        description: post.seo?.description ?? post.summary,
        path: `/news/${post.slug}`,
        type: 'article',
        publishedTime: structuredDate(post.publishDate),
        noIndex: post.seo?.noIndex,
        noFollow: post.seo?.noFollow,
    });
}

export default async function NewsDetailPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const post = await readNewsBySlug(slug);
    if (!post) notFound();

    const others = toPlain(await listTrendingUpdates({ limit: 8 }));
    const relatedPath = publicNewsInternalPath(post.internalUrl, siteConfig.url);
    const source = publicNewsSource(post.externalUrl, siteConfig.url) ?? (relatedPath ? null : publicNewsSource(post.internalUrl, siteConfig.url));

    return (
        <>
            <JsonLd
                data={[
                    buildArticleJsonLd({
                        title: post.title,
                        kind: 'news',
                        slug: post.slug,
                        excerpt: post.summary,
                        contentHtml: post.contentHtml,
                        publishedAt: post.publishDate,
                        sourceUrl: source ?? undefined,
                    }),
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'News', href: '/news' },
                        { label: post.title, href: `/news/${post.slug}` },
                    ]),
                ]}
            />

            <PageHeader
                variant="directory"
                eyebrow={TRENDING_CATEGORY_LABELS[post.category as TrendingCategory] ?? post.category}
                title={post.title}
                description={post.summary}
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'News', href: '/news' },
                    { label: post.title },
                ]}
                actions={<SafeLink href={source} className="min-h-11 rounded-xl bg-navy px-4 text-sm font-bold text-white hover:bg-navy-800">Open linked source</SafeLink>}
            />

            <div className="shell py-6">
                <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
                    <div className="min-w-0 space-y-4">
                        <div className="rounded-panel border border-line bg-white p-4 shadow-card md:p-6">
                            <p className="mb-3 flex flex-wrap items-center gap-2 border-b border-line pb-3 text-[11.5px] text-ink-soft">
                                <Badge tone="navy">
                                    {TRENDING_CATEGORY_LABELS[post.category as TrendingCategory] ?? post.category}
                                </Badge>
                                {structuredDate(post.publishDate) ? <span>Published {formatDate(post.publishDate)}</span> : <span>Publication date not recorded</span>}
                                {post.expiryDate ? <span>Listed notice end: {formatDate(post.expiryDate)}</span> : null}
                            </p>

                            <div className="mb-4 rounded-xl border border-navy-100 bg-navy-50/60 p-3 text-sm leading-relaxed text-ink-soft">
                                <p className="font-bold text-navy-900">{source ? `Linked source: ${displayHost(source)}` : 'External source not recorded'}</p>
                                <p className="mt-1 text-xs">Confirm current status, dates and instructions with the issuing organisation before applying or paying.</p>
                                <SafeLink href={source} className="mt-2 min-h-10 text-xs font-bold text-navy-700 underline underline-offset-2">Open linked source</SafeLink>
                            </div>
                            {!isBlankHtml(post.contentHtml) || /<(?:img|video|table)\b/i.test(post.contentHtml ?? '') ? <RichText html={post.contentHtml} className="break-words" /> : <p className="text-sm leading-relaxed text-ink-soft">{post.summary || 'The full notice text is not recorded. Check the linked source or the issuing organisation for details.'}</p>}
                            {relatedPath && relatedPath !== `/news/${post.slug}` ? <Link href={relatedPath} className="mt-4 inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-semibold text-navy-700 hover:bg-navy-50">View related page →</Link> : null}

                        </div>

                        <CtaBanner
                            title="Not sure how this affects you?"
                            description="Ask a counsellor — free — and get a clear next step for your application."
                            ctaLabel="Book free counselling"
                            ctaUrl="/book-counselling"
                        />
                    </div>

                    <aside>
                        <SectionCard title="More updates" icon="Flame">
                            <ul className="space-y-2.5">
                                {others
                                    .filter((item) => item.slug !== post.slug)
                                    .slice(0, 6)
                                    .map((item) => (
                                        <li key={String(item._id)}>
                                            <Link href={`/news/${item.slug}`} className="group block">
                                                <span className="block break-words text-sm font-semibold text-ink group-hover:text-navy-700">
                                                    {item.title}
                                                </span>
                                                <span className="mt-0.5 block text-[10.5px] text-ink-soft">
                                                    {formatDate(item.publishDate)}
                                                </span>
                                            </Link>
                                        </li>
                                    ))}
                            </ul>
                            <Link href="/news" className="link-more mt-3 inline-flex">
                                All updates →
                            </Link>
                        </SectionCard>
                    </aside>
                </div>
            </div>
        </>
    );
}
