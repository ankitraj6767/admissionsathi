import { NextResponse, type NextRequest } from 'next/server';
import { siteConfig } from '@/config/site';
import { configuredPublicExportOrigin } from '@/lib/configured-public-export-origin';
import { normalizeComparisonSlugs, formatComparisonValue } from '@/lib/college-comparison';
import { renderTablePdf, type PdfTableSection } from '@/lib/pdf/table-pdf';
import { rateLimit } from '@/lib/rate-limit';
import { logger } from '@/lib/logger';
import { buildPublicComparisonSpreadsheet,publicComparisonProfileLink,type PublicComparisonSpreadsheet } from '@/lib/public-comparison-spreadsheet';
import { formatDate } from '@/lib/utils';
import {
    buildComparison,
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

/** Use the same exact allowlisted public projection as CSV; never the raw
 * catalogue/admin note rows, private share metadata or raw database IDs. */
function toSections(snapshot:PublicComparisonSpreadsheet,origin:string|null):PdfTableSection[] {
    const sections:PdfTableSection[]=[{heading:'Selected public institutions',rows:[
        ['Institution',...snapshot.colleges.map(c=>c.name)],
        [origin?'Public profile':'Public profile path',...snapshot.colleges.map(c=>publicComparisonProfileLink(origin,c.slug))],
        ...['courses','fees','placements','reviews'].map(section=>[section+(origin?' profile':' profile path'),...snapshot.colleges.map(c=>publicComparisonProfileLink(origin,c.slug,section))]),
        ['Profile source status',...snapshot.colleges.map(c=>c.sourceStatus==='source-recorded'?'Profile source recorded; separate metric evidence required':c.sourceStatus==='demonstration'?'Demonstration figures hidden':'Source not confirmed')],
        ...(snapshot.contexts??[]).map(row=>[row.label,...row.values.map(value=>value??'Not reported')]),
    ]}];
    for(const metric of snapshot.metrics){
        const values=metric.values.map(value=>typeof value==='number'&&metric.unit.startsWith('INR')?String(value):formatComparisonValue(metric.label,value));
        const row=[metric.label+' ('+metric.unit+')',...values];
        const existing=sections.find(section=>section.heading===metric.group);
        const rows=[row,...(metric.sourceUrls?.some(Boolean)?[['NIRF source table',...metric.sourceUrls.map(url=>url??'Not reported')]]:[])];
        // The interpretation is shared evidence scope, not free-form record text.
        if(metric.label==='NIRF overall rank'||metric.label==='NIRF category rank')rows.push(['Rank scope: '+metric.interpretation,...snapshot.colleges.map(()=>'')]);
        if(existing)existing.rows.push(...rows);
        else sections.push({heading:metric.group,rows});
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
        if(comparison.availability==='unavailable'||comparison.catalogueAvailable===false){
            return NextResponse.json({error:'The comparison catalogue is temporarily unavailable.'},{status:503,headers:responseHeaders});
        }
        const snapshot=buildPublicComparisonSpreadsheet(comparison);
        if (snapshot.colleges.length === 0) {
            return NextResponse.json({ error: 'No published colleges matched.' }, { status: 404, headers: responseHeaders });
        }

        const exportOrigin = configuredPublicExportOrigin();
        const pdf = renderTablePdf({
            title: 'College Comparison',
            subtitle: `${snapshot.colleges.length} loaded public institutions | Generated ${formatDate(new Date())}`,
            columns: ['Metric', ...snapshot.colleges.map((_college,index) => 'College '+(index+1))],
            columnWidths: [1.7, ...snapshot.colleges.map(() => 1)],
            wrapCells:true,
            sections: toSections(snapshot,exportOrigin),
            footerNote: `${siteConfig.name} — ${siteConfig.tagline}${exportOrigin ? ` · ${exportOrigin}` : ''}`,
            disclaimer:
                (!exportOrigin?'Internal profile paths are relative; open them on the verified Admission Sathi site you used. ':'')+(snapshot.availability==='partial'?'Some catalogue evidence was temporarily unavailable; missing values are not zero. ':'')+'Not reported is not zero. Profile sources and exact rank edition links are not independent validation of every metric. INR amounts require recorded currency where applicable; verify fee schedules, years, periods and placement cohorts. Demonstration figures, free-form notes and private IDs are excluded.',
        });

        const fileName = `admission-sathi-comparison-${snapshot.colleges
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
