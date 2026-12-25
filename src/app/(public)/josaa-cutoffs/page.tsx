import { ArrowUpRight, Database, History, ShieldCheck } from 'lucide-react';
import { Breadcrumbs } from '@/components/shared/page-header';
import { JosaaCutoffExplorer } from '@/components/predictors/josaa-cutoff-explorer';
import { buildMetadata } from '@/lib/seo/metadata';
import { JOSAA_ARCHIVE_URL, JOSAA_COVERAGE, JOSAA_RESULT_URL } from '@/lib/josaa-cutoffs';
import { josaaCutoffRows } from '@/lib/josaa-cutoff-data';

export const metadata = buildMetadata({
    title: 'JoSAA 2026 Round 5 IIT Cutoff Explorer | Historical Opening & Closing Ranks',
    description: 'Explore 160 official historical opening and closing rank records across 11 B.Tech programmes at IIT Bombay, Delhi, Kanpur and Madras. Filter by exact seat type, quota and gender pool.',
    path: '/josaa-cutoffs',
});

export default function JosaaCutoffsPage() {
    return (
        <>
            <section className="bg-linear-to-br from-navy-900 via-navy-800 to-navy-600 text-white">
                <div className="shell py-7 md:py-10">
                    <Breadcrumbs tone="dark" items={[{ label: 'Home', href: '/' }, { label: 'Predictors', href: '/predictors' }, { label: 'JoSAA cutoff explorer' }]} />
                    <div className="mt-5 max-w-4xl">
                        <p className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-white">
                            <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Official JoSAA source · Historical data
                        </p>
                        <h1 className="mt-3 text-[clamp(1.9rem,4vw,3rem)] font-extrabold leading-tight tracking-tight text-white">
                            Explore historical IIT opening and closing ranks.
                        </h1>
                        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-navy-50 sm:text-base">
                            Review the published JoSAA 2026 Round 5 records by exact seat type and gender pool. This focused reference is not an admission predictor.
                        </p>
                        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-white">
                            <span>4 IITs</span><span>11 programme–institute combinations</span><span>160 historical records</span>
                        </div>
                        <a href={JOSAA_ARCHIVE_URL} target="_blank" rel="noopener noreferrer"
                            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/35 bg-white/10 px-4 text-sm font-bold text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                            Open official JoSAA archive <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        </a>
                    </div>
                </div>
            </section>
            <div className="shell space-y-5 py-6 md:py-8">
                <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex items-start gap-3 rounded-panel border border-line bg-white p-4 shadow-card">
                        <Database className="mt-0.5 h-5 w-5 shrink-0 text-navy-700" aria-hidden="true" />
                        <div>
                            <h2 className="text-sm font-extrabold text-ink">Limited coverage, explicitly labelled</h2>
                            <p className="mt-1 text-sm leading-relaxed text-ink-soft">Only the selected B.Tech programmes at IIT Bombay, IIT Delhi, IIT Kanpur and IIT Madras. Not the complete JoSAA archive.</p>
                        </div>
                    </div>
                    <div className="flex items-start gap-3 rounded-panel border border-line bg-white p-4 shadow-card">
                        <History className="mt-0.5 h-5 w-5 shrink-0 text-navy-700" aria-hidden="true" />
                        <div>
                            <h2 className="text-sm font-extrabold text-ink">2026 · Round 5 · All India</h2>
                            <p className="mt-1 text-sm leading-relaxed text-ink-soft">Extracted {JOSAA_COVERAGE.checkedLabel} (UTC) from the official opening and closing ranks table. No other round or year is implied.</p>
                        </div>
                    </div>
                </div>
                <JosaaCutoffExplorer rows={josaaCutoffRows} />
                <section className="rounded-panel border border-line bg-white p-4 sm:p-5" aria-labelledby="josaa-source-title">
                    <h2 id="josaa-source-title" className="text-sm font-extrabold text-navy-800">Source and interpretation</h2>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                        Published by the Joint Seat Allocation Authority (JoSAA) and hosted by the National Informatics Centre. Source selection: Round 5, Indian Institute of Technology, all institutes, programmes and seat categories. The 160 records shown are a focused extract, not the full 3,380-row table.
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                        Five records contain preparatory rank P suffixes. Their original rank strings and distinct rank list are displayed, without numeric conversion or comparison. Confirm current counselling rules and official figures before acting.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                        <a href={JOSAA_RESULT_URL} target="_blank" rel="noopener noreferrer" className="text-sm font-bold text-navy-700 underline underline-offset-4">Official 2026 opening and closing ranks</a>
                        <a href={JOSAA_ARCHIVE_URL} target="_blank" rel="noopener noreferrer" className="text-sm font-bold text-navy-700 underline underline-offset-4">JoSAA OR-CR archive</a>
                    </div>
                </section>
            </div>
        </>
    );
}
