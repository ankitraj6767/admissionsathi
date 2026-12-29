import type { Metadata } from 'next';
import { ArrowDown, ArrowRight, BarChart3, Compass, GraduationCap, ListChecks, ShieldCheck } from 'lucide-react';
import { HISTORICAL_RANK_GUIDES } from '@/config/historical-rank-guides';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { CtaBanner, SectionCard } from '@/components/shared/content-blocks';
import { EmptyState, IconTile } from '@/components/ui/primitives';
import { VERIFIED_PREDICTOR_SLUGS, getVerifiedPredictorEntrypoint, type VerifiedPredictorSlug } from '@/lib/verified-predictor-entrypoints';
import { getPredictorList } from '@/services/predictor.service';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildItemListJsonLd } from '@/lib/seo/json-ld';

export const metadata: Metadata = buildMetadata({
    title: 'Rank Predictors, College Predictors and Official Cutoff Guides',
    description:
        'Browse published admissions prediction tools where available and separate official historical rank, merit and mark guides. Historical data is not a guarantee of admission.',
    path: '/predictors',
});

/** A visible metric label keeps similar-looking evidence routes distinct. */
const EVIDENCE_METRICS: Record<VerifiedPredictorSlug, string> = {
    'jee-main-college-predictor': 'Historical ranks',
    'jee-advanced-college-predictor': 'Opening & closing ranks',
    'neet-ug-college-predictor': 'Historical ranks',
    'neet-pg-college-predictor': 'Historical ranks',
    'cuet-college-predictor': 'DU minimum scores',
    'cat-college-predictor': 'Minimum percentile policy',
    'clat-college-predictor': 'Historical ranks',
};

/** Match the student's result type to a distinct task, without implying conversion. */
const RESULT_SHORTCUTS = [
    { id: 'predictor-marks', label: 'I have marks', detail: 'Rank evidence', icon: BarChart3 },
    { id: 'predictor-cutoffs', label: 'I have a rank or score', detail: 'College cutoffs', icon: GraduationCap },
    { id: 'predictor-cat', label: 'I have CAT percentiles', detail: 'Admission policy', icon: ListChecks },
] as const;

function ResultShortcuts() {
    return (
        <nav aria-label="Choose guidance by your result" className="grid min-w-0 grid-cols-3 gap-1.5 sm:gap-2.5">
            {RESULT_SHORTCUTS.map(({ id, label, detail, icon: Icon }) => (
                <a key={id} href={'#'+id} className="flex min-h-11 min-w-0 flex-col gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-2.5 text-left transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:flex-row sm:items-center sm:gap-3 sm:p-3">
                    <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-white/80 sm:h-5 sm:w-5"/>
                    <span className="min-w-0">
                        <span className="block break-words text-xs font-bold leading-snug text-white sm:text-sm">{label}</span>
                        <span className="mt-0.5 block break-words text-[11px] leading-snug text-white/80 sm:text-xs">{detail}</span>
                    </span>
                </a>
            ))}
        </nav>
    );
}

// The utility message wraps at narrow phone widths; keep focus visible below the two-row sticky header.
const TASK_FOCUS = 'scroll-mt-3 max-[380px]:scroll-mt-7 rounded-sm text-lg font-extrabold text-navy-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';

function TaskLink({ href, label, detail }: { href: string; label: string; detail: string }) {
    return <Link href={href} className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line p-3 text-sm font-bold text-navy-800 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">
        <span className="min-w-0">{label} <span className="block text-xs font-normal text-ink-soft">{detail}</span></span>
        <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0"/>
    </Link>;
}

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
                title="Rank & college predictors"
                description="Start with your marks, scorecard or rank. Find the right official evidence for your exam and plan your next admission step with the correct historical comparison."
                variant="directory"
                breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Predictors' }]}
            />

            <div className="shell space-y-4 py-4 sm:space-y-5 sm:py-6">
                <section aria-labelledby="predictor-exam-guides" className="min-w-0 overflow-hidden rounded-2xl border border-navy-100 bg-card shadow-card">
                    <div className="grid min-w-0 gap-3 bg-navy-900 p-3 text-white sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] lg:items-center">
                        <div className="min-w-0">
                            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-white/80"><ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0"/> Source-aware guidance</p>
                            <a href="#predictor-start" className="mt-1.5 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-bold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:text-base">
                                <span className="min-w-0 break-words">Choose by marks, rank or percentile</span> <ArrowDown aria-hidden="true" className="h-4 w-4 shrink-0"/>
                            </a>
                        </div>
                        <ResultShortcuts />
                    </div>
                    <div className="p-3 sm:p-5">
                        <div className="min-w-0 max-w-3xl">
                            <p className="text-xs font-bold uppercase tracking-wide text-navy-600">Find your exam</p>
                            <h2 id="predictor-exam-guides" className="mt-1 text-xl font-extrabold text-navy-900 sm:text-2xl">{evidenceGuides.length} official evidence guides</h2>
                            <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">Open the exact exam and source scope. These tools are available independently of published predictor datasets. None is a prediction of admission probability.</p>
                        </div>
                        <ul className="mt-3 grid min-w-0 gap-2.5 min-[375px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {evidenceGuides.map(({slug,entry}) => (
                            <li key={slug} className="min-w-0">
                                <Link href={`/predictors/${slug}`} aria-labelledby={slug+'-title'} aria-describedby={slug+'-metric '+slug+'-source '+slug+'-scope'} className="group flex h-full min-h-11 min-w-0 flex-col rounded-xl border border-line bg-white p-3 transition-colors hover:border-navy-300 hover:bg-navy-50/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600 sm:p-4">
                                    <div className="flex min-w-0 items-start justify-between gap-1.5">
                                        <h3 id={slug+'-title'} className="min-w-0 break-words text-sm font-extrabold text-navy-900 [overflow-wrap:anywhere] sm:text-base">{entry.exam} <span className="block text-xs font-semibold text-ink-soft">admission evidence</span></h3>
                                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-navy-50 text-navy-700 group-hover:bg-navy-100"><ArrowRight aria-hidden="true" className="h-4 w-4"/></span>
                                    </div>
                                    <p id={slug+'-metric'} className="mt-2 self-start rounded-md bg-navy-50 px-2 py-1 text-xs font-bold text-navy-800 [overflow-wrap:anywhere]">{EVIDENCE_METRICS[slug]}</p>
                                    <p id={slug+'-source'} className="mt-2 break-words text-xs font-semibold leading-relaxed text-navy-700">{entry.source}</p>
                                    <p id={slug+'-scope'} className="mt-2 flex-1 break-words text-xs leading-relaxed text-ink-soft [overflow-wrap:anywhere]">{entry.scope}</p>
                                    <span className="mt-3 border-t border-line pt-2 text-xs font-bold text-navy-700 underline underline-offset-2 sm:text-sm">Open evidence guide →</span>
                                </Link>
                            </li>
                        ))}
                        </ul>
                    </div>
                </section>

                <section aria-labelledby="predictor-start" className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 id="predictor-start" tabIndex={-1} className="scroll-mt-3 max-[380px]:scroll-mt-7 text-xl font-extrabold text-navy-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">What would you like to do?</h2>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-50 px-3 py-1.5 text-xs font-bold text-navy-700"><ShieldCheck aria-hidden="true" className="h-4 w-4"/> Source-aware guidance</span>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                        <article className="flex min-w-0 flex-col rounded-2xl border border-navy-100 bg-card p-5 shadow-card sm:p-6">
                            <div className="flex items-center gap-3">
                                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700"><BarChart3 aria-hidden="true" className="h-6 w-6"/></span>
                                <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wide text-navy-600">I have marks</p><h3 id="predictor-marks" tabIndex={-1} className={TASK_FOCUS}>Explore rank evidence</h3></div>
                            </div>
                            <p className="mt-3 text-sm leading-relaxed text-ink-soft">Use reviewed score-to-rank evidence only where comparable historical data exists.</p>
                            <ul className="mt-4 space-y-2">
                                <li><TaskLink href="/rank-evidence" label="JEE Advanced" detail="Historical CRL planning range · held-out 2026 evaluation"/></li>
                                <li><TaskLink href="/jee-advanced-category-rank-evidence" label="JEE Advanced category rank evidence" detail="Separate held-out ordinary rank lists; CRL-PwD historical brackets only"/></li>
                                <li><TaskLink href="/neet-ug-score-evidence" label="NEET UG" detail="NTA historical aggregate score and AIR bounds, not a fitted rank model"/></li>
                            </ul>
                            <p className="mt-auto pt-4 text-xs leading-relaxed text-ink-soft">No current-rank conversion is implied. Other exams need comparable source data before a marks-to-rank estimate can be offered.</p>
                        </article>
                        <article className="flex min-w-0 flex-col rounded-2xl border border-navy-100 bg-card p-5 shadow-card sm:p-6">
                            <div className="flex items-center gap-3">
                                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-700"><GraduationCap aria-hidden="true" className="h-6 w-6"/></span>
                                <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wide text-navy-600">I have a scorecard or rank</p><h3 id="predictor-cutoffs" tabIndex={-1} className={TASK_FOCUS}>Compare college cutoffs</h3></div>
                            </div>
                            <p className="mt-3 text-sm leading-relaxed text-ink-soft">Match the counselling route, programme, rank list, category, quota and round. Compare your result with official historical thresholds.</p>
                            <div className="mt-4 rounded-xl bg-surface p-3">
                                <p className="text-sm font-bold text-navy-900">{HISTORICAL_RANK_GUIDES.length} historical source guides</p>
                                <p className="mt-1 text-xs leading-relaxed text-ink-soft">National and state counselling for engineering, medicine, management, design, science and more. Guide count, not a count of predicted seats.</p>
                            </div>
                            <Link href="/historical-admission-ranks" className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-navy-700 px-4 py-2 text-sm font-bold text-white hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Find cutoff guides by exam or state <ArrowRight aria-hidden="true" className="h-4 w-4"/></Link>
                            <div className="mt-3"><TaskLink href="/josaa-final-stage-backtest" label="JoSAA historical interval audit" detail="Selected NIT CSE final regular stages · separate 2026 holdout, misses and abstentions"/></div>
                            <p className="mt-auto pt-4 text-xs leading-relaxed text-ink-soft">Historical comparison and its audit are not a future cutoff forecast, admission probability or offer.</p>
                        </article>
                        <article className="flex min-w-0 flex-col rounded-2xl border border-navy-100 bg-card p-5 shadow-card sm:p-6 md:col-span-2 lg:col-span-1">
                            <div className="flex items-center gap-3">
                                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-600"><ListChecks aria-hidden="true" className="h-6 w-6"/></span>
                                <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wide text-navy-600">I have CAT percentiles</p><h3 id="predictor-cat" tabIndex={-1} className={TASK_FOCUS}>Check admission policy</h3></div>
                            </div>
                            <p className="mt-3 text-sm leading-relaxed text-ink-soft">Check published minimum requirements and, where explicitly documented, the institution’s own profile-score formula.</p>
                            <ul className="mt-4 space-y-2">
                                <li><TaskLink href="/cat-minimum-percentile-criteria" label="IIM minimum CAT criteria" detail="Exact overall and sectional policy thresholds for reviewed programmes"/></li>
                                <li><TaskLink href="/iim-guwahati-profile-score" label="IIM Guwahati profile score" detail="MBA 2027–29 · published Stage 2 educational calculation, CAT 2026"/></li>
                            </ul>
                            <p className="mt-auto pt-4 text-xs leading-relaxed text-ink-soft">Meeting minimum criteria or calculating a published score does not determine an interview call, selection or admission chance.</p>
                        </article>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-navy-50 p-3 sm:p-4">
                        <p className="flex min-w-0 items-start gap-2 text-sm text-navy-800"><Compass aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0"/><span><strong>Not sure which test or counselling process?</strong> Look up the official exam information and authority before comparing a result. Exam catalogue coverage does not imply a predictor is available.</span></p>
                        <div className="flex flex-wrap gap-x-4 text-sm font-bold text-navy-700">
                            <Link href="/exams" className="inline-flex min-h-11 items-center underline underline-offset-2">Browse exams</Link>
                            <Link href="/official-exam-catalogue" className="inline-flex min-h-11 items-center underline underline-offset-2">Official exam catalogue</Link>
                            <Link href="/counselling-authorities" className="inline-flex min-h-11 items-center underline underline-offset-2">Official authorities</Link>
                        </div>
                    </div>
                </section>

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
                                        className="flex h-full min-h-11 flex-col rounded-panel border border-line bg-white p-4 hover:border-navy-200 hover:shadow-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600"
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
                                        <span className="mt-3 inline-flex min-h-11 items-center self-start rounded-[8px] bg-orange-50 px-3 text-[11.5px] font-bold text-orange-700">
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
