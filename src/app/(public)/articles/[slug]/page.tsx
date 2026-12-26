import type { Metadata } from 'next';
import { cache } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import { CtaBanner, FaqAccordion, SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { ArticleReadingContent } from '@/components/articles/article-reading-content';
import { prepareArticleDisplay } from '@/lib/html/sanitize';
import { getArticleBySlug, listRelatedArticles } from '@/db/repositories/content.repository';
import { cached, CACHE_TAGS, CACHE_TTL } from '@/lib/cache';
import { ViewCountTracker } from '@/components/analytics/view-count-tracker';
import { formatDate } from '@/lib/utils';
import { structuredPublicationDates } from '@/lib/seo/evidence';
import { buildMetadata } from '@/lib/seo/metadata';
import {
    JsonLd,
    buildArticleJsonLd,
    buildBreadcrumbJsonLd,
    buildFaqJsonLd,
} from '@/lib/seo/json-ld';

// Metadata and the page share one published-article read for this render.
const readArticle = cache(getArticleBySlug);
// Keep publication status and the live view counter fresh. Only reuse the sidebar.
const readRelated = cached(
    async (criteria: Parameters<typeof listRelatedArticles>[0]) =>
        (await listRelatedArticles(criteria, 4)).map(({ slug, title, category }) => ({ slug, title, category })),
    ['article-sidebar'],
    { tags: [CACHE_TAGS.articles], revalidate: CACHE_TTL.medium },
);

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const article = await readArticle(slug);
    if (!article) return buildMetadata({ title: 'Article not found', path: `/articles/${slug}`, noIndex: true });

    const dates = structuredPublicationDates(article.publishedAt, article.updatedAt);
    const author = typeof article.authorName === 'string' ? article.authorName.trim() : '';
    return buildMetadata({
        title: article.seo?.title ?? article.title,
        description: article.seo?.description ?? article.excerpt,
        path: `/articles/${article.slug}`,
        ogImage: article.featuredImage?.url,
        type: 'article',
        publishedTime: dates.datePublished,
        modifiedTime: dates.dateModified,
        authors: author ? [author] : undefined,
        keywords: article.tags,
        noIndex: article.seo?.noIndex,
        noFollow: article.seo?.noFollow,
    });
}

export default async function ArticleDetailPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const article = await readArticle(slug);
    if (!article) notFound();

    const related = await readRelated({ _id: article._id, category: article.category, tags: article.tags });

    const dates = structuredPublicationDates(article.publishedAt, article.updatedAt);
    const author = typeof article.authorName === 'string' ? article.authorName.trim() : '';
    const authorType = /^Admission Sathi(?: Editorial (?:Team|Desk))?$/i.test(author) ? 'Organization' : author && article.author ? 'Person' : undefined;
    const faqJson = buildFaqJsonLd((article.faqs ?? []).map((f) => ({ question: f.question, answer: f.answer })));
    const display = prepareArticleDisplay(article.contentHtml, article.tableOfContents);
    // FAQ headings can contain authored anchors too. Allocate any collisions
    // against the article body and prior answers, preserving safe unique IDs.
    const reservedIds = [...display.ids];
    const faqs = (article.faqs ?? []).map(f => {
        const answer = prepareArticleDisplay(f.answer,undefined,reservedIds);
        reservedIds.push(...answer.ids);
        return {question:f.question,answer:answer.html??''};
    });
    const readingMinutes = Number.isInteger(article.readingTimeMinutes) && article.readingTimeMinutes > 0 ? article.readingTimeMinutes : undefined;
    const recordedViews = Number.isInteger(article.viewCount) && article.viewCount >= 0 ? article.viewCount : undefined;


    return (
        <>
            <ViewCountTracker entity="article" id={String(article._id)} slug={article.slug} />
            <JsonLd
                data={[
                    buildArticleJsonLd({
                        title: article.title,
                        slug: article.slug,
                        excerpt: article.excerpt,
                        contentHtml: article.contentHtml,
                        image: article.featuredImage?.url,
                        authorName: author || undefined,
                        authorType,
                        publishedAt: dates.datePublished,
                        updatedAt: dates.dateModified,
                    }),
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Articles', href: '/articles' },
                        { label: article.title, href: `/articles/${article.slug}` },
                    ]),
                    ...(faqJson ? [faqJson] : []),
                ]}
            />

            <PageHeader
                eyebrow={article.category}
                title={article.title}
                description={article.excerpt}
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Articles', href: '/articles' },
                    { label: article.category, href: `/articles?category=${encodeURIComponent(article.category)}` },
                ]}
            />

            <div className="shell py-6">
                <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
                    <article className="min-w-0 space-y-4">
                        <div className="rounded-panel border border-line bg-white p-4 shadow-card md:p-6">
                            <div className="mb-4 border-b border-line pb-3">
                                <p className="text-sm font-semibold text-ink">{author || 'Author not recorded'}</p>
                                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
                                    {dates.datePublished ? <span>Published <time dateTime={dates.datePublished}>{formatDate(dates.datePublished)}</time></span> : <span>Publication date not recorded</span>}
                                    {dates.dateModified && dates.dateModified !== dates.datePublished ? <span>Updated <time dateTime={dates.dateModified}>{formatDate(dates.dateModified)}</time></span> : null}
                                    <span>{readingMinutes===undefined?'Reading time not recorded':`${readingMinutes} min read`}</span>
                                    <span>{recordedViews===undefined?'Views not recorded':`${recordedViews.toLocaleString('en-IN')} recorded views`}</span>
                                </p>
                            </div>
                            <p className="mb-4 rounded-xl border border-navy-100 bg-navy-50/60 p-3 text-xs leading-relaxed text-ink-soft">Editorial guidance. Confirm current eligibility, dates and costs with the issuing authority before applying or paying. Browse the <Link href="/institution-admission-notices" className="font-semibold text-navy-700 underline">reviewed institution notices</Link> and <Link href="/official-exam-resources" className="font-semibold text-navy-700 underline">official exam resources</Link> separately.</p>

                            <ArticleReadingContent html={display.html} headings={display.headings} hasFaq={faqs.length>0}/>

                            {article.tags?.length ? (
                                <div className="mt-5 flex flex-wrap gap-1.5 border-t border-line pt-4">
                                    {article.tags.map((tag) => (
                                        <Link key={tag} href={`/articles?tag=${encodeURIComponent(tag)}`} className="chip">
                                            #{tag}
                                        </Link>
                                    ))}
                                </div>
                            ) : null}
                        </div>

                        {faqs.length ? (
                            <section id="article-faqs" tabIndex={-1} aria-label="Frequently asked questions" className="scroll-mt-10 rounded-xl focus-visible:outline [&_summary]:min-h-11">
                                <SectionCard title="FAQs" icon="CircleHelp">
                                    <FaqAccordion faqs={faqs} />
                                </SectionCard>
                            </section>
                        ) : null}

                        <CtaBanner
                            title="Want this reviewed for your own case?"
                            description="Discuss your marks and budget with a counsellor. Appointment details are confirmed separately."
                            ctaLabel="Request counselling"
                            ctaUrl="/book-counselling"
                        />
                    </article>

                    <aside className="space-y-4">
                        {related.length > 0 ? (
                            <SectionCard title="Related articles" icon="Newspaper">
                                <ul className="space-y-2.5">
                                    {related.map((item) => (
                                        <li key={item.slug}>
                                            <Link href={`/articles/${item.slug}`} className="group block min-h-11 rounded-lg py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
                                                <Badge tone="neutral">{item.category}</Badge>
                                                <span className="mt-1 block break-words text-sm font-semibold text-ink group-hover:text-navy-700">
                                                    {item.title}
                                                </span>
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

export const dynamicParams = false;
export async function generateStaticParams() {
    const { publishedParams } = await import('@/services/static-catalog');
    return publishedParams('article');
}
