import { NextResponse, type NextRequest } from 'next/server';
import { siteConfig } from '@/config/site';
import { normalizeComparisonSlugs } from '@/lib/college-comparison';
import { renderTablePdf, type PdfTableSection } from '@/lib/pdf/table-pdf';
import { rateLimit } from '@/lib/rate-limit';
import { logger } from '@/lib/logger';
import { formatDate } from '@/lib/utils';
import {
    buildComparison,
    formatComparisonValue,
    getComparisonByShareId,
} from '@/services/comparison.service';

/**
 * Server-side PDF export of a college comparison.
 *
 * A Route Handler rather than a Server Action because the response is a binary
 * file download, which an action cannot return. Slugs arrive either directly
 * (`?slugs=a,b,c`) or via a saved comparison (`?share=abc12345`).
 *
 * Everything is re-derived on the server from the slugs, so a caller cannot
 * inject fabricated fees or rankings into a document that carries our branding.
 */
export const dynamic = 'force-dynamic';

/** Turns the flat comparison matrix into one PDF section per attribute group. */
function toSections(rows: Awaited<ReturnType<typeof buildComparison>>['rows']): PdfTableSection[] {
    const sections: PdfTableSection[] = [];

    for (const row of rows) {
        const cells = [row.label, ...row.values.map((value) => formatComparisonValue(row.label, value))];
        const existing = sections.find((section) => section.heading === row.group);
        if (existing) existing.rows.push(cells);
        else sections.push({ heading: row.group, rows: [cells] });
    }

    return sections;
}

export async function GET(request: NextRequest) {
    const url = new URL(request.url);
    const responseHeaders = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' };

    // Rendering is cheap but not free, and the endpoint is public.
    const limited = await rateLimit({ key: 'compare:pdf', limit: 10, windowSeconds: 300 });
    if (!limited.success) {
        return NextResponse.json(
            { error: 'Too many exports. Please try again in a few minutes.' },
            { status: 429, headers: { ...responseHeaders, 'Retry-After': String(limited.retryAfterSeconds) } },
        );
    }

    try {
        let slugs = normalizeComparisonSlugs(url.searchParams.getAll('slugs'), siteConfig.compare.maxColleges);

        const shareId = url.searchParams.get('share');
        if (slugs.length === 0 && shareId) {
            const saved = await getComparisonByShareId(shareId);
            slugs = normalizeComparisonSlugs(saved?.collegeSlugs, siteConfig.compare.maxColleges);
            if (!slugs.length) return NextResponse.json({ error: 'This comparison share is unavailable.' }, { status: 404, headers: responseHeaders });
        }

        if (slugs.length === 0) {
            return NextResponse.json(
                { error: 'Add at least one college to export a comparison.' },
                { status: 400, headers: responseHeaders },
            );
        }

        const comparison = await buildComparison(slugs);
        if (comparison.colleges.length === 0) {
            return NextResponse.json({ error: 'No published colleges matched.' }, { status: 404, headers: responseHeaders });
        }

        const pdf = renderTablePdf({
            title: 'College Comparison',
            subtitle: `${comparison.colleges.map((college) => college.name).join('  ·  ')}   |   Generated ${formatDate(new Date())}`,
            columns: ['Parameter', ...comparison.colleges.map((college) => college.shortName || college.name)],
            columnWidths: [1.7, ...comparison.colleges.map(() => 1)],
            sections: toSections(comparison.rows),
            footerNote: `${siteConfig.name} — ${siteConfig.tagline} · ${siteConfig.url}`,
            disclaimer:
                'Not reported means no suitable recorded value, not zero. Source notes and reporting years are shown as recorded, not independent verification. Demonstration figures are hidden. Verify fees, dates and placements with the institute or official authority.',
        });

        const fileName = `admission-sathi-comparison-${comparison.colleges
            .map((college) => college.slug)
            .join('-')
            .slice(0, 80)}.pdf`;

        return new NextResponse(pdf as unknown as BodyInit, {
            headers: {
                'Content-Type': 'application/pdf',
                'Content-Disposition': `attachment; filename="${fileName}"`,
                'Content-Length': String(pdf.byteLength),
                ...responseHeaders,
                'X-Content-Type-Options': 'nosniff',
            },
        });
    } catch {
        logger.error('compare.pdf_failed');
        return NextResponse.json({ error: 'Could not generate the PDF.' }, { status: 500, headers: responseHeaders });
    }
}
