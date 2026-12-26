import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { siteConfig } from '@/config/site';
import { configuredPublicExportOrigin } from '@/lib/configured-public-export-origin';
import { calculateEmi } from '@/lib/finance/emi';
import { renderTablePdf, type PdfTableSection } from '@/lib/pdf/table-pdf';
import { rateLimit } from '@/lib/rate-limit';
import { logger } from '@/lib/logger';
import { formatDate } from '@/lib/utils';
import { loanScenarioMoney } from '@/lib/finance/catalogue-trust';

/**
 * Downloadable EMI + amortisation summary.
 *
 * A Route Handler because the response is a binary file. The schedule is
 * recomputed here from the raw inputs rather than accepted from the client, so
 * the document can never contain figures we did not calculate.
 */
export const dynamic = 'force-dynamic';

const explicitNumber = (schema: z.ZodNumber) => z.preprocess(value => typeof value === 'string' && value.trim() ? Number(value) : value, schema);

/** Bounds mirror `calculatorSchema` in src/actions/finance.actions.ts. */
const querySchema = z.object({
    amount: explicitNumber(z.number().min(10_000).max(50_000_000)),
    rate: explicitNumber(z.number().min(0).max(30)),
    tenure: explicitNumber(z.number().int().min(6).max(360)),
    moratorium: explicitNumber(z.number().int().min(0).max(120)).default(0),
    fee: explicitNumber(z.number().min(0).max(10)).default(0),
    capitalise: z
        .enum(['0', '1', 'true', 'false'])
        .default('1')
        .transform((value) => value === '1' || value === 'true'),
});

// Fixed-width PDF cells must not truncate large INR values with grouping
// separators or the currency glyph. Column headers explicitly identify INR.
const pdfAmount = (value:number) => value.toFixed(2);

/** Amortisation rows are grouped by year so a 120-month schedule stays scannable. */
function scheduleSections(schedule: ReturnType<typeof calculateEmi>['schedule']): PdfTableSection[] {
    const sections: PdfTableSection[] = [];

    for (const row of schedule) {
        const year = Math.ceil(row.month / 12);
        const heading = `Repayment year ${year}`;
        const cells = [
            `Month ${row.month}`,
            pdfAmount(row.openingBalance),
            pdfAmount(row.emi),
            pdfAmount(row.interest),
            pdfAmount(row.principal),
            pdfAmount(row.closingBalance),
        ];

        const existing = sections.find((section) => section.heading === heading);
        if (existing) existing.rows.push(cells);
        else sections.push({ heading, rows: [cells] });
    }

    return sections;
}

export async function GET(request: NextRequest) {
    const limited = await rateLimit({ key: 'loan:pdf', limit: 10, windowSeconds: 300 });
    if (!limited.success) {
        return NextResponse.json(
            { error: 'Too many downloads. Please try again in a few minutes.' },
            { status: 429, headers: { 'Retry-After': String(limited.retryAfterSeconds) } },
        );
    }

    const parsed = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) {
        return NextResponse.json(
            { error: 'Check the loan amount, interest rate and tenure and try again.' },
            { status: 400 },
        );
    }

    try {
        const { amount, rate, tenure, moratorium, fee, capitalise } = parsed.data;

        const result = calculateEmi({
            loanAmount: amount,
            annualRatePercent: rate,
            tenureMonths: tenure,
            moratoriumMonths: moratorium,
            processingFeePercent: fee,
            capitaliseMoratoriumInterest: capitalise,
        });

        const summary: PdfTableSection = {
            heading: 'Loan summary',
            rows: [
                ['Loan amount', pdfAmount(amount), '', '', '', ''],
                ['Annual rate', `${rate}%`, '', '', '', ''],
                ['Repayment months', `${tenure} months`, '', '', '', ''],
                ['Moratorium months', `${moratorium} months`, '', '', '', ''],
                [
                    'Morat. interest',
                    pdfAmount(result.moratoriumInterest),
                    capitalise ? 'Capitalised' : 'Paid separately',
                    '',
                    '',
                    '',
                ],
                ['Principal repaid', pdfAmount(result.principal), '', '', '', ''],
                ['Monthly EMI', pdfAmount(result.emi), '', '', '', ''],
                ['Repayment interest', pdfAmount(result.repaymentInterest), '', '', '', ''],
                ['Total interest', pdfAmount(result.totalInterest), '', '', '', ''],
                ['Morat. paid separately', pdfAmount(result.moratoriumInterestPaidSeparately), '', '', '', ''],
                ['Processing fee', pdfAmount(result.processingFee), `${fee}%`, '', '', ''],
                ['Principal + interest', pdfAmount(result.totalRepayment), '', '', '', ''],
                ['Total cash outflow', pdfAmount(result.totalCost), '', '', '', ''],
                ['Commitment months', `${result.effectiveTenureMonths} months`, '', '', '', ''],
            ],
        };

        const exportOrigin = configuredPublicExportOrigin();
        const pdf = renderTablePdf({
            title: 'Hypothetical Education Loan Summary',
            subtitle: `${loanScenarioMoney(amount)} at ${rate}% over ${tenure} months   |   Generated ${formatDate(new Date())}`,
            columns: ['Item / month', 'Amount/open INR', 'EMI INR', 'Interest INR', 'Principal INR', 'Closing INR'],
            columnWidths: [1.2, 1.20, 0.98, 1, 1, 1.15],
            sections: [summary, ...scheduleSections(result.schedule)],
            footerNote: `${siteConfig.name} — ${siteConfig.tagline}${exportOrigin ? ` · ${exportOrigin}` : ''}`,
            disclaimer:
                'Hypothetical only, not a loan offer. Assumes full upfront disbursal, fixed annual rate, simple moratorium interest, and monthly repayment. All money cells are INR; total cash outflow includes the selected separate fee. Taxes, insurance, staged disbursal and rate changes are excluded. Final instalment may differ by rounding. Confirm the lender’s written schedule.',
        });

        return new NextResponse(pdf as unknown as BodyInit, {
            headers: {
                'Content-Type': 'application/pdf',
                'Content-Disposition': `attachment; filename="admission-sathi-loan-summary-${amount}-${rate}-${tenure}.pdf"`,
                'Content-Length': String(pdf.byteLength),
                'Cache-Control': 'private, no-store',
                'X-Content-Type-Options': 'nosniff',
                'Referrer-Policy': 'no-referrer',
            },
        });
    } catch (error) {
        logger.error('loan.summary_pdf_failed', {
            error: error instanceof Error ? error.message : String(error),
        });
        return NextResponse.json({ error: 'Could not generate the summary.' }, { status: 500 });
    }
}
