import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildArticleJsonLd, buildCollegeJsonLd, buildCourseJsonLd, buildEventJsonLd, buildFaqJsonLd, buildItemListJsonLd, JsonLd } from '@/lib/seo/json-ld';
import { buildMetadata } from '@/lib/seo/metadata';
import { localCanonicalPath, structuredDate, structuredPublicationDates, structuredWebUrl } from '@/lib/seo/evidence';

describe('trusted structured data', () => {
    it('uses the news URL and correct type, while preserving source citation and actual published dates', () => {
        const news = buildArticleJsonLd({ title: 'Notice', kind: 'news', slug: 'notice', publishedAt: '2026-12-26', sourceUrl: 'https://example.org/notice' });
        expect(news['@type']).toBe('NewsArticle');
        expect(news.url).toMatch(/\/news\/notice$/);
        expect(news.mainEntityOfPage).toEqual({ '@type': 'WebPage', '@id': news.url });
        expect(news.datePublished).toBe('2026-12-26');
        expect(news.citation).toBe('https://example.org/notice');
        expect(news.author).toBeUndefined();
        const article = buildArticleJsonLd({ title: 'Guide', slug: 'guide', authorName: 'Admission Sathi Editorial Team', authorType: 'Organization' });
        expect(article['@type']).toBe('Article');
        expect(article.url).toMatch(/\/articles\/guide$/);
        expect(article.author).toEqual({ '@type': 'Organization', name: 'Admission Sathi Editorial Team' });
    });
    it('does not misrepresent a guide as an actual full-time course provided by the platform', () => {
        const guide = buildCourseJsonLd({ name: 'Bachelor of Technology', slug: 'btech', level: 'Undergraduate' });
        expect(guide['@type']).toBe('WebPage');
        expect(guide.about).toMatchObject({ name: 'Bachelor of Technology' });
        expect(guide).not.toHaveProperty('provider');
        expect(guide).not.toHaveProperty('hasCourseInstance');
        expect(guide).not.toHaveProperty('offers');
    });
    it('only emits bounded approved-review ratings and no fake pricing or availability', () => {
        const college = { name: 'College', slug: 'college' };
        expect(buildCollegeJsonLd({ ...college, rating: { count: 12, overall: 4.8 } }).aggregateRating).toBeUndefined();
        for (const rating of [{ count: 0, overall: 5 }, { count: 2.5, overall: 4 }, { count: 2, overall: 0 }, { count: 2, overall: 6 }, { count: 2, overall: NaN }, { count: Infinity, overall: 4 }]) {
            expect(buildCollegeJsonLd({ ...college, rating, ratingSource: 'approved-reviews' }).aggregateRating).toBeUndefined();
        }
        const verified = buildCollegeJsonLd({ ...college, rating: { count: 10, overall: 4.456 }, ratingSource: 'approved-reviews', website: 'javascript:alert(1)', foundingDate: 9999 });
        expect(verified.aggregateRating).toEqual({ '@type': 'AggregateRating', ratingValue: 4.5, reviewCount: 10, bestRating: 5, worstRating: 1 });
        expect(verified.sameAs).toBeUndefined();
        expect(verified.foundingDate).toBeUndefined();
        expect(verified).not.toHaveProperty('offers');
    });
    it('requires explicit source evidence for events, preserves date precision, never assumes offline attendance', () => {
        const input = { name: 'Exam', slug: 'exam', startDate: '2027-04-10' };
        expect(buildEventJsonLd(input)).toBeNull();
        expect(buildEventJsonLd({ ...input, verifiedSource: true, sourceUrl: 'javascript:alert(1)' })).toBeNull();
        expect(buildEventJsonLd({ ...input, verifiedSource: true, sourceUrl: 'https://issuer.example/notice', endDate: '2027-04-09' })).toBeNull();
        const event = buildEventJsonLd({ ...input, verifiedSource: true, sourceUrl: 'https://issuer.example/notice' });
        expect(event?.startDate).toBe('2027-04-10');
        expect(event).not.toHaveProperty('eventAttendanceMode');
        expect(event).not.toHaveProperty('offers');
    });
    it('omits empty and duplicate FAQs and unsafe hidden markup', () => {
        const faq = buildFaqJsonLd([
            { question: 'Question?', answer: '<p>Answer</p><script>hidden-secret</script>' },
            { question: ' question? ', answer: '<p>Duplicate</p>' },
            { question: 'Empty?', answer: '<p>&nbsp;</p>' },
            { question: ' ', answer: 'Orphan' },
        ]);
        expect(faq?.mainEntity).toEqual([{ '@type': 'Question', name: 'Question?', acceptedAnswer: { '@type': 'Answer', text: 'Answer' } }]);
        expect(buildFaqJsonLd([{ question: 'Empty?', answer: '<p><br></p>' }])).toBeNull();
        const html = renderToStaticMarkup(<JsonLd data={{ name: '</script><script>bad</script>' }} />);
        expect(html).not.toContain('<script>bad</script>');
        expect(html).toContain('\\u003c/script>');
    });
    it('deduplicates identical destinations and does not corrupt absolute URLs', () => {
        const list = buildItemListJsonLd([{ name: 'One', url: '/colleges/one' }, { name: 'Duplicate', url: '/colleges/one' }, { name: 'Two', url: 'https://example.org/two' }, { name: 'Unsafe', url: 'javascript:alert(1)' }], 'List');
        expect(list.numberOfItems).toBe(2);
        expect(list.itemListElement).toEqual([expect.objectContaining({ position: 1, name: 'One' }), expect.objectContaining({ position: 2, url: 'https://example.org/two' })]);
    });
});

describe('SEO dates and canonical consistency', () => {
    it('rejects invalid, rolled over, and timezone-less fields safely', () => {
        expect(structuredDate('2027-02-30')).toBeUndefined();
        expect(structuredDate('2027-02-30T10:00:00+05:30')).toBeUndefined();
        expect(structuredDate('2027-01-01T10:00:00')).toBeUndefined();
        expect(structuredDate(new Date('invalid'))).toBeUndefined();
        expect(structuredDate('2027-01-01')).toBe('2027-01-01');
        expect(structuredDate('2027-01-01T10:00:00+05:30')).toBe('2027-01-01T04:30:00.000Z');
        expect(structuredPublicationDates('2027-01-02', '2027-01-01').dateModified).toBeUndefined();
    });
    it('keeps canonical and OG URLs aligned, respects noindex/nofollow and rejects unsafe destinations', () => {
        const metadata = buildMetadata({ title: 'Guide', path: '/articles', pagination: { page: 2, totalPages: 3 }, noIndex: true, noFollow: true, ogImage: 'javascript:alert(1)' });
        expect(metadata.alternates?.canonical).toBe('/articles?page=2');
        expect(metadata.openGraph?.url).toBe('/articles?page=2');
        expect(metadata.robots).toMatchObject({ index: false, follow: false, googleBot: { index: false, follow: false } });
        expect(metadata.openGraph?.images).toBeUndefined();
        expect(localCanonicalPath('//evil.example')).toBeUndefined();
        expect(localCanonicalPath('https://evil.example/')).toBeUndefined();
        expect(structuredWebUrl('https://user@evil.example/')).toBeUndefined();
        expect(buildMetadata({ title: 'Bad', path: '//evil.example' }).robots).toMatchObject({ index: false });
        expect(buildMetadata({ title: 'News', type: 'article', path: '/news/test', publishedTime: 'bad' }).openGraph).not.toMatchObject({ publishedTime: 'bad' });
    });
});
