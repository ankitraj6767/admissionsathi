import { siteConfig } from '@/config/site';
import { absoluteUrl, truncate } from '@/lib/utils';
import { resolveBranding } from '@/lib/branding';
import { stripHtmlTags } from '@/lib/html/sanitize';
import { structuredDate, structuredPublicationDates, structuredWebUrl } from './evidence';
import { sanitizePublicSettings } from '@/lib/public-settings';

type Json = Record<string, unknown>;

/** Renders one or many JSON-LD blocks. Values are JSON-serialised, never raw HTML. */
export function JsonLd({ data }: { data: Json | Json[] }) {
    const blocks = Array.isArray(data) ? data : [data];
    return (
        <>
        {
            blocks.map((block, index) => (
                <script
          key= { index }
          type = "application/ld+json"
          // JSON.stringify output is safe here: no user HTML is interpolated.
          dangerouslySetInnerHTML = {{ __html: JSON.stringify(block).replace(/</g, '\\u003c') }}
        />
      ))
}
</>
  );
}

export function buildOrganizationJsonLd(rawSettings: Record<string, unknown>): Json {
    const settings = sanitizePublicSettings(rawSettings);
    const branding = resolveBranding(settings);
    const phone = typeof settings['contact.phone'] === 'string' && settings['contact.phone'] ? settings['contact.phone'] : undefined;
    const email = typeof settings['contact.email'] === 'string' && settings['contact.email'] ? settings['contact.email'] : undefined;
    const socials = [
        'social.facebook',
        'social.instagram',
        'social.youtube',
        'social.linkedin',
        'social.twitter',
    ]
        .map((key) => settings[key])
        .filter((v): v is string => typeof v === 'string' && v.length > 0)
        .map(structuredWebUrl)
        .filter((v): v is string => Boolean(v));

    return {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: branding.name,
        alternateName: branding.name,
        url: siteConfig.url,
        logo: structuredWebUrl(branding.logoUrl),
        slogan: branding.tagline,
        description:
            typeof settings['seo.defaultDescription'] === 'string'
                ? settings['seo.defaultDescription']
                : siteConfig.description,
        sameAs: socials,
        contactPoint: phone || email ? [
            {
                '@type': 'ContactPoint',
                contactType: 'customer support',
                telephone: phone,
                email,
                areaServed: 'IN',
            },
        ] : undefined,
    };
}

export function buildWebsiteJsonLd(settings: Record<string, unknown> = {}): Json {
    const branding = resolveBranding(settings);
    return {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: branding.name,
        url: siteConfig.url,
        potentialAction: {
            '@type': 'SearchAction',
            target: {
                '@type': 'EntryPoint',
                urlTemplate: `${siteConfig.url}/search?q={search_term_string}`,
            },
            'query-input': 'required name=search_term_string',
        },
    };
}

export function buildBreadcrumbJsonLd(items: { label: string; href?: string }[]): Json {
    return {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: items.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: item.label,
            ...(structuredWebUrl(item.href) ? { item: structuredWebUrl(item.href) } : {}),
        })),
    };
}

export function buildFaqJsonLd(faqs: { question: string; answer: string }[]): Json | null {
    const seen = new Set<string>();
    const mainEntity = faqs.flatMap(faq => {
        const question = typeof faq.question === 'string' ? faq.question.trim() : '';
        const answer = stripHtmlTags(faq.answer).replace(/&nbsp;|&#160;/gi, ' ').trim();
        const key = question.toLowerCase().replace(/\s+/g, ' ');
        if (!question || !answer || seen.has(key)) return [];
        seen.add(key);
        return [{ '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } }];
    });
    return mainEntity.length ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity } : null;
}

export function buildArticleJsonLd(article: {
    title: string;
    slug: string;
    kind?: 'article' | 'news';
    excerpt?: string;
    contentHtml?: string;
    image?: string;
    authorName?: string;
    authorType?: 'Person' | 'Organization';
    publishedAt?: string | Date;
    updatedAt?: string | Date;
    sourceUrl?: string;
}): Json {
    const news = article.kind === 'news';
    const pageUrl = absoluteUrl(`/${news ? 'news' : 'articles'}/${encodeURIComponent(article.slug)}`);
    const image = structuredWebUrl(article.image);
    const authorName = article.authorName?.trim();
    const description = stripHtmlTags(article.excerpt || article.contentHtml);
    const { datePublished, dateModified } = structuredPublicationDates(article.publishedAt, article.updatedAt);
    return {
        '@context': 'https://schema.org',
        '@type': news ? 'NewsArticle' : 'Article',
        '@id': pageUrl + '#article',
        url: pageUrl,
        headline: truncate(article.title, 110),
        description: description ? truncate(description, 250) : undefined,
        image: image ? [image] : undefined,
        author: authorName && article.authorType ? { '@type': article.authorType, name: authorName } : undefined,
        publisher: {
            '@type': 'Organization',
            name: siteConfig.name,
            logo: { '@type': 'ImageObject', url: absoluteUrl('/brand/logo.svg') },
        },
        datePublished,
        dateModified,
        citation: structuredWebUrl(article.sourceUrl),
        mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
    };
}

/**
 * College schema.
 * Only emits fields we actually hold, so we never publish invented ratings or fees.
 */
export function buildCollegeJsonLd(college: {
    name: string;
    slug: string;
    description?: string;
    logoUrl?: string;
    cityName?: string;
    stateName?: string;
    address?: string;
    phone?: string;
    website?: string;
    foundingDate?: number;
    rating?: { overall: number; count: number };
    /** Must be the public approved-review aggregate, not catalogue seed values. */
    ratingSource?: 'approved-reviews';
}): Json {
    const json: Json = {
        '@context': 'https://schema.org',
        '@type': 'CollegeOrUniversity',
        name: college.name,
        url: absoluteUrl(`/colleges/${college.slug}`),
        description: college.description ? truncate(college.description, 300) : undefined,
        logo: structuredWebUrl(college.logoUrl),
        telephone: college.phone,
        sameAs: structuredWebUrl(college.website),
        foundingDate: Number.isInteger(college.foundingDate) && college.foundingDate! >= 1000 && college.foundingDate! <= new Date().getUTCFullYear() ? String(college.foundingDate) : undefined,
        address: {
            '@type': 'PostalAddress',
            streetAddress: college.address,
            addressLocality: college.cityName,
            addressRegion: college.stateName,
            addressCountry: 'IN',
        },
    };

    if (college.ratingSource === 'approved-reviews' && college.rating
        && Number.isSafeInteger(college.rating.count) && college.rating.count > 0
        && Number.isFinite(college.rating.overall) && college.rating.overall >= 1 && college.rating.overall <= 5) {
        json.aggregateRating = {
            '@type': 'AggregateRating',
            ratingValue: Number(college.rating.overall.toFixed(1)),
            reviewCount: college.rating.count,
            bestRating: 5,
            worstRating: 1,
        };
    }

    return json;
}

// This is an editorial guide to a qualification, not a course sold or taught
// by Admission Sathi. Do not claim a provider, CourseInstance or attendance mode.
export function buildCourseJsonLd(course: {
    name: string;
    slug: string;
    description?: string;
    level?: string;
}): Json {
    const description = stripHtmlTags(course.description);
    const url = absoluteUrl(`/courses/${encodeURIComponent(course.slug)}`);
    return {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        '@id': url,
        name: course.name,
        description: description ? truncate(description, 300) : undefined,
        url,
        about: { '@type': 'Thing', name: course.name, ...(course.level ? { description: course.level } : {}) },
    };
}

/** For future dedicated, issuer-reviewed event pages only. An exam overview can
 * contain multiple sessions or tentative dates; it is not automatically an Event. */
export function buildEventJsonLd(exam: {
    name: string;
    slug: string;
    startDate?: string | Date;
    endDate?: string | Date;
    description?: string;
    organizer?: string;
    sourceUrl?: string;
    verifiedSource?: boolean;
}): Json | null {
    const startDate = structuredDate(exam.startDate);
    const endDate = structuredDate(exam.endDate);
    const source = structuredWebUrl(exam.sourceUrl);
    if (!exam.verifiedSource || !source || !startDate || (exam.endDate && (!endDate || Date.parse(endDate) < Date.parse(startDate)))) return null;
    return {
        '@context': 'https://schema.org',
        '@type': 'EducationEvent',
        name: exam.name,
        startDate,
        endDate,
        url: absoluteUrl(`/exams/${encodeURIComponent(exam.slug)}`),
        description: exam.description ? truncate(stripHtmlTags(exam.description), 250) : undefined,
        organizer: exam.organizer ? { '@type': 'Organization', name: exam.organizer } : undefined,
        subjectOf: { '@type': 'WebPage', url: source },
    };
}

export function buildItemListJsonLd(
    items: { name: string; url: string }[],
    listName: string,
): Json {
    const seen = new Set<string>();
    const valid = items.flatMap(item => {
        const url = structuredWebUrl(item.url);
        if (!url || !item.name.trim() || seen.has(url)) return [];
        seen.add(url);
        return [{ name: item.name, url }];
    });
    return {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: listName,
        numberOfItems: valid.length,
        itemListElement: valid.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: item.name,
            url: item.url,
        })),
    };
}
