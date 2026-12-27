import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { CtaBanner, SectionCard } from '@/components/shared/content-blocks';
import { EmptyState, IconTile } from '@/components/ui/primitives';
import { VERIFIED_PREDICTOR_SLUGS, getVerifiedPredictorEntrypoint } from '@/lib/verified-predictor-entrypoints';
import { getPredictorList } from '@/services/predictor.service';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildItemListJsonLd } from '@/lib/seo/json-ld';

export const metadata: Metadata = buildMetadata({
    title: 'College Predictors and Official Historical Rank Guides',
    description:
        'Browse published admissions prediction tools where available and separate official historical rank, merit and mark guides. Historical data is not a guarantee of admission.',
    path: '/predictors',
});

export default async function PredictorsPage() {
    const published = await getPredictorList();
    const predictors = published.filter(row => !getVerifiedPredictorEntrypoint(row.slug));
    const evidenceGuides = VERIFIED_PREDICTOR_SLUGS.map(slug => ({ slug, entry: getVerifiedPredictorEntrypoint(slug)! }));

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Predictors', href: '/predictors' },
                    ]),
                    buildItemListJsonLd(
                        [...evidenceGuides.map(({slug,entry}) => ({ name: entry.exam + ' admission evidence', url: `/predictors/${slug}` })), ...predictors.map((p) => ({ name: p.name, url: `/predictors/${p.slug}` }))],
                        'Admission evidence and catalogue tools',
                    ),
                ]}
            />

            <PageHeader
                eyebrow="Admission tools"
                title="College predictors"
                description="Explore published rule-based predictors where a matching dataset is available, or review official historical rank and merit records directly. Neither is a guarantee of admission."
                breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Predictors' }]}
            />

            <div className="shell space-y-4 py-6">
                <SectionCard title="Official rank evidence and marks-to-rank planning" icon="BarChart3">
                    <p className="text-sm leading-relaxed text-ink-soft">Explore a JEE Advanced CRL planning interval calibrated against official historical score–rank tables, with held-out 2026 evaluation. Compare official rank and score cutoff pathways for JEE Main, NEET UG, NEET PG, CUET, CAT and CLAT where comparable evidence is available.</p>
                    <Link href="/rank-evidence" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Explore rank evidence and planning range →</Link>
                </SectionCard>

                <SectionCard title="Official historical rank and cutoff guides" icon="BookOpenCheck">
                    <p className="text-sm leading-relaxed text-ink-soft">Browse source-linked national and state counselling records, clearly separated by exam, category, year, round and metric. These are independent evidence guides, not prediction results.</p>
                    <Link href="/historical-admission-ranks" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Explore historical admission ranks →</Link>
                </SectionCard>

                <SectionCard title={`${evidenceGuides.length} official evidence guides`} icon="BookOpenCheck" description="These source-native tools are available independently of published predictor datasets. Each uses its own historical source or documented selection criteria; none is a prediction of admission probability.">
                    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {evidenceGuides.map(({slug,entry}) => (
                            <li key={slug}>
                                <Link href={`/predictors/${slug}`} className="flex h-full min-h-11 flex-col rounded-panel border border-line bg-white p-4 hover:border-navy-200 hover:shadow-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">
                                    <h3 className="break-words text-sm font-extrabold text-navy-900">{entry.exam} admission evidence</h3>
                                    <p className="mt-1 text-xs font-semibold text-navy-700">{entry.source}</p>
                                    <p className="mt-2 flex-1 text-xs leading-relaxed text-ink-soft">{entry.scope}</p>
                                    <span className="mt-3 self-start text-sm font-bold text-navy-700 underline underline-offset-2">Open evidence guide →</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </SectionCard>

                <SectionCard title="Other published catalogue tools" icon="Target" description="These separately published profiles use their own datasets where a matching reviewed dataset is available.">
                    {predictors.length === 0 ? (
                        <EmptyState
                            icon="Target"
                            title="No other published catalogue tools listed"
                            description="You can still explore the official historical source guides above. Availability of a matching dataset is not implied."
                        />
                    ) : (
                        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {predictors.map((predictor) => (
                                <li key={String(predictor._id)}>
                                    <Link
                                        href={`/predictors/${predictor.slug}`}
                                        className="flex h-full flex-col rounded-panel border border-line bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-navy-200 hover:shadow-raised"
                                    >
                                        <div className="flex items-start gap-3">
                                            <IconTile icon={predictor.icon} tone={predictor.themeColor} />
                                            <div className="min-w-0">
                                                <p className="text-[13.5px] font-extrabold text-ink">{predictor.name}</p>
                                                <p className="text-[11px] text-ink-soft">{predictor.subtitle}</p>
                                            </div>
                                        </div>
                                        <p className="mt-2.5 line-clamp-3 text-[12px] leading-relaxed text-ink-soft">
                                            {predictor.description}
                                        </p>
                                        <span className="mt-3 inline-flex h-8 items-center self-start rounded-[8px] bg-orange-50 px-3 text-[11.5px] font-bold text-orange-700">
                                            {predictor.ctaLabel ?? 'Check Now'} →
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </SectionCard>

                <SectionCard title="How dataset-based comparison tools work" icon="Info">
                    <ol className="list-decimal space-y-1.5 pl-5 text-[12.5px] text-ink-soft">
                        <li>Admins import verified previous-year closing data (rank, percentile or score) per exam.</li>
                        <li>Datasets are validated, previewed and versioned before publishing.</li>
                        <li>Your input is compared against the closing values for your category, quota and round.</li>
                        <li>Compare your score or rank with recorded historical thresholds; the result is a historical fit label, not an empirically measured probability.</li>
                        <li>Historical comparison is not an offer, forecast or guarantee of admission.</li>
                    </ol>
                </SectionCard>

                <CtaBanner
                    title="Prefer a human review of your options?"
                    description="Book a free counselling session and a counsellor will build your preference list with you."
                    ctaLabel="Book free counselling"
                    ctaUrl="/book-counselling"
                />
            </div>
        </>
    );
}
