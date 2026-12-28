import type { Metadata } from 'next';
import { ArrowRight, ClipboardCheck, ShieldCheck } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import { FaqAccordion, SectionCard } from '@/components/shared/content-blocks';
import { PredictorRunner } from '@/components/predictors/predictor-runner';
import { MedicalPgSourceLinks } from '@/components/predictors/medical-pg-source-links';
import { getPredictor, getPredictorList, getPredictorOptions } from '@/services/predictor.service';
import { getLayoutSettings } from '@/services/public-layout.service';
import { readString } from '@/services/settings.service';
import { getVerifiedPredictorEntrypoint, withVerifiedPredictorParams, type VerifiedPredictorEntrypoint } from '@/lib/verified-predictor-entrypoints';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildFaqJsonLd } from '@/lib/seo/json-ld';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const verified = getVerifiedPredictorEntrypoint(slug);
    if (verified) {
        return buildMetadata({
            title: `${verified.exam} — Official Admission Evidence`,
            description: verified.scope,
            path: `/predictors/${slug}`,
        });
    }
    const predictor = await getPredictor(slug);
    if (!predictor) {
        return buildMetadata({ title: 'Predictor not found', path: `/predictors/${slug}`, noIndex: true });
    }
    return buildMetadata({
        title: predictor.seo?.title ?? `${predictor.name} — Compare Historical Cutoffs`,
        description: predictor.seo?.description ?? predictor.description,
        path: `/predictors/${predictor.slug}`,
    });
}

/** These public source tools do not use legacy datasets or collect scorecards. */
function VerifiedSourcePage({ entry }: { entry: VerifiedPredictorEntrypoint }) {
    return (
        <>
            <PageHeader
                eyebrow="Official admission evidence"
                title={`${entry.exam} admission guidance`}
                description="Compare official historical evidence or published admission criteria."
                variant="directory"
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Predictors', href: '/predictors' },
                    { label: entry.exam },
                ]}
            />
            <div className="shell space-y-4 py-6">
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.55fr)]">
                    <section className="min-w-0 space-y-4 rounded-2xl border border-navy-100 bg-card p-5 shadow-sm sm:p-7" aria-labelledby="source-tool-title">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-50 px-3 py-1.5 text-xs font-bold text-navy-700"><ShieldCheck aria-hidden="true" className="h-4 w-4"/> Official source</span>
                            <p className="text-xs font-bold text-navy-600">{entry.source}</p>
                        </div>
                        <h2 id="source-tool-title" className="text-2xl font-extrabold text-navy-900">{entry.action}</h2>
                        <p className="text-sm leading-relaxed text-ink-soft">{entry.scope}</p>
                        <div className="rounded-xl border border-line bg-surface p-4">
                            <h3 className="flex items-center gap-2 text-sm font-bold text-navy-900"><ClipboardCheck aria-hidden="true" className="h-5 w-5"/> Before you compare</h3>
                            <p className="mt-2 text-sm leading-relaxed text-ink-soft">Use the exact metric and scope named by the source. Match the applicable programme, counselling year, category, rank list, quota and round where the tool requires them. Never enter a different rank or score scale.</p>
                        </div>
                        <Link href={entry.href} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-navy-700 px-4 py-2 text-sm font-bold text-white hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700">
                            Open official evidence tool <ArrowRight aria-hidden="true" className="h-4 w-4"/>
                        </Link>
                        <p className="rounded-xl bg-navy-50 p-3 text-sm leading-relaxed text-navy-900">
                            Source-specific comparison, not an admission probability or a guarantee. No marks-to-rank conversion is implied.
                        </p>
                    </section>
                    <aside aria-labelledby="other-evidence-title" className="min-w-0 space-y-3 rounded-2xl border border-line bg-card p-5 sm:p-6">
                        <h2 id="other-evidence-title" className="text-lg font-extrabold text-navy-900">Other ways to plan</h2>
                        {entry.exam === "JEE Advanced" ? <>
                            <p className="text-sm leading-relaxed text-ink-soft">The separate score–CRL planning range uses reviewed 2021–2026 aggregate score and rank evidence, conditional on CRL eligibility. It is not a conversion to a current rank, a category rank, or an IIT seat prediction.</p>
                            <Link href="/rank-evidence" className="flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Separate JEE Advanced CRL planning range</Link>
                        </> : null}
                        {entry.exam === "NEET UG" ? <>
                            <p className="text-sm leading-relaxed text-ink-soft">Have marks instead of AIR? Review published aggregate score-count thresholds, which support historical bounds, not a precise marks-to-rank conversion.</p>
                            <Link href="/neet-ug-score-evidence" className="flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">NTA historical score and rank bounds</Link>
                            <p className="text-xs leading-relaxed text-ink-soft">Looking for postgraduate medical counselling? It is a separate examination and rank scope.</p>
                            <Link href="/predictors/neet-pg-college-predictor" className="flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Separate NEET PG guidance</Link>
                        </> : null}
                        {entry.exam === "NEET PG" ? <MedicalPgSourceLinks/> : null}
                        {entry.exam !== "JEE Advanced" && entry.exam !== "NEET UG" ? <p className="text-sm leading-relaxed text-ink-soft">This tool compares published admission records or criteria. It does not generate an exam rank from raw marks or estimate a future seat.</p> : null}
                        {entry.exam === "CLAT UG" ? <Link href="/clat-pg-historical-ranks" className="flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">CLAT PG LL.M. historical ranks</Link> : null}
                        <p className="border-t border-line pt-3 text-sm leading-relaxed text-ink-soft">If your programme or counselling route is not covered here, look for a separate official guide. Missing evidence is not proof that seats are unavailable.</p>
                        <Link href="/historical-admission-ranks" className="flex min-h-11 items-center py-2 text-sm font-bold text-navy-700 underline underline-offset-2">Find a guide for another counselling route</Link>
                        <Link href="/counselling-authorities" className="flex min-h-11 items-center py-2 text-sm font-bold text-navy-700 underline underline-offset-2">Check the current official authority</Link>
                        <Link href="/predictors" className="flex min-h-11 items-center py-2 text-sm font-bold text-navy-700 underline underline-offset-2">All predictors</Link>
                    </aside>
                </div>
            </div>
        </>
    );
}

export default async function PredictorPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const verified = getVerifiedPredictorEntrypoint(slug);
    if (verified) return <VerifiedSourcePage entry={verified} />;
    const predictor = await getPredictor(slug);
    if (!predictor) notFound();

    const [options, settings, others] = await Promise.all([
        getPredictorOptions(String(predictor._id)),
        getLayoutSettings(),
        getPredictorList(),
    ]);

    const faqJson = buildFaqJsonLd(
        (predictor.faqs ?? []).map((f) => ({ question: f.question, answer: f.answer })),
    );

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Predictors', href: '/predictors' },
                        { label: predictor.name, href: `/predictors/${predictor.slug}` },
                    ]),
                    ...(faqJson ? [faqJson] : []),
                ]}
            />

            <PageHeader
                eyebrow={predictor.examShortName ? `${predictor.examShortName} tool` : 'Admission tool'}
                title={predictor.name}
                description={predictor.description}
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Predictors', href: '/predictors' },
                    { label: predictor.examShortName ?? predictor.name },
                ]}
            />

            <div className="shell py-6">
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
                    <div className="space-y-4">
                        <PredictorRunner
                            predictorSlug={predictor.slug}
                            predictorName={predictor.name}
                            metric={predictor.metric}
                            disclaimer={predictor.disclaimer}
                            options={options}
                            consentText={readString(settings, 'legal.consentText', 'I agree to be contacted.')}
                        />

                        {predictor.faqs?.length ? (
                            <SectionCard title="FAQs" icon="CircleHelp">
                                <FaqAccordion faqs={predictor.faqs.map((f) => ({ question: f.question, answer: f.answer }))} />
                            </SectionCard>
                        ) : null}
                    </div>

                    <aside className="space-y-4">
                        <SectionCard title="What you need" icon="ListChecks">
                            <ul className="list-disc space-y-1.5 pl-5 text-[12.5px] text-ink-soft">
                                <li>
                                    Your {predictor.metric === 'rank' ? 'All India Rank' : predictor.metric} from the scorecard
                                </li>
                                <li>Reservation category exactly as claimed in the application</li>
                                <li>Home state, if you are applying under a state quota</li>
                                <li>The counselling round you are planning for</li>
                            </ul>
                        </SectionCard>

                        <SectionCard title="Other predictors" icon="LayoutGrid">
                            <ul className="space-y-1.5">
                                {others
                                    .filter((p) => p.slug !== predictor.slug)
                                    .slice(0, 6)
                                    .map((p) => (
                                        <li key={String(p._id)}>
                                            <Link
                                                href={`/predictors/${p.slug}`}
                                                className="block truncate rounded-[9px] px-2 py-1.5 text-[12.5px] font-semibold text-ink hover:bg-muted hover:text-navy-700"
                                            >
                                                {p.name}
                                            </Link>
                                        </li>
                                    ))}
                            </ul>
                        </SectionCard>

                        {predictor.examShortName ? (
                            <SectionCard title="Exam information" icon="FileText">
                                <p className="text-[12.5px] text-ink-soft">
                                    Check dates, eligibility, pattern and counselling details for{' '}
                                    <span className="font-semibold text-ink">{predictor.examShortName}</span>.
                                </p>
                                <Link href="/exams" className="link-more mt-2 inline-flex">
                                    Open exam pages →
                                </Link>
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
    return withVerifiedPredictorParams(await publishedParams('predictor'));
}
