import { AICTE_2026_NSP, verifiedAicteDemoScholarship } from '@/config/aicte-scholarships-2026';
import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import {
    CtaBanner,
    FaqAccordion,
    KeyValueGrid,
    RichText,
    SectionCard,
} from '@/components/shared/content-blocks';
import { ScholarshipStatus } from '@/components/scholarships/scholarship-status';
import { getScholarship } from '@/services/finance.service';
import { formatCurrency } from '@/lib/utils';
import { listedScholarshipAmount, recordedScholarshipDate, scholarshipSource } from '@/lib/scholarship-presentation';
import { withHealthyReads, UncacheableRead } from '@/lib/db-read-context';
import { listStates } from '@/db/repositories/geo.repository';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildFaqJsonLd } from '@/lib/seo/json-ld';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const detail = await getScholarship(slug);
    if (!detail) {
        return buildMetadata({ title: 'Scholarship not found', path: `/scholarships/${slug}`, noIndex: true });
    }
    const { scholarship } = detail;
    const verified = verifiedAicteDemoScholarship(scholarship);
    if (verified) {
        return buildMetadata({
            title: verified.title,
            description: verified.description,
            path: `/scholarships/${scholarship.slug}`,
            noIndex: scholarship.seo?.noIndex,
            noFollow: scholarship.seo?.noFollow,
        });
    }
    return buildMetadata({
        title: scholarship.seo?.title ?? `${scholarship.name} — Eligibility, Amount & Application`,
        description: scholarship.seo?.description ?? scholarship.description,
        path: `/scholarships/${scholarship.slug}`,
        noIndex: scholarship.seo?.noIndex,
        noFollow: scholarship.seo?.noFollow,
    });
}

export default async function ScholarshipDetailPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const detail = await withHealthyReads(()=>getScholarship(slug)).catch(error=>{if(error instanceof UncacheableRead)return undefined;throw error;});
    if (detail === undefined) return <><PageHeader title="Scholarship currently unavailable" description="The catalogue could not be loaded. Check official references or try again later." /><div className="shell py-8"><Link href="/scholarship-finder" className="font-bold underline">Explore official sources</Link></div></>;
    if (!detail) notFound();

    const { scholarship, related } = detail;
    const verified = verifiedAicteDemoScholarship(scholarship);
    if (verified) return <OfficialAicteScholarship scholarship={verified} slug={scholarship.slug} />;
    const source = scholarshipSource(scholarship);
    const stateIds = new Set((scholarship.targetStates??[]).map(String));
    const states = stateIds.size ? await listStates({limit:40}) : [];
    const targetStates = states.filter(state=>stateIds.has(String(state._id))).map(state=>state.name);
    const faqJson = buildFaqJsonLd(
        (scholarship.faqs ?? []).map((f) => ({ question: f.question, answer: f.answer })),
    );
    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Scholarships', href: '/scholarships' },
                        { label: scholarship.name, href: `/scholarships/${scholarship.slug}` },
                    ]),
                    ...(faqJson ? [faqJson] : []),
                ]}
            />

            <PageHeader
                eyebrow={scholarship.providerType}
                title={scholarship.name}
                description={scholarship.description}
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Scholarships', href: '/scholarships' },
                    { label: scholarship.name },
                ]}
                actions={
                    source.applicationUrl ? (
                        <a
                            href={source.applicationUrl}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                            className="inline-flex h-10 items-center rounded-[10px] bg-orange px-4 text-[13px] font-bold text-white hover:bg-orange-600"
                        >
                            Open recorded application portal
                        </a>
                    ) : undefined
                }
            />

            <div className="shell py-6">
                <div className="mb-4 rounded-panel border border-navy-100 bg-navy-50 p-4">
                    <h2 className="font-bold text-navy-900">Check the source before applying</h2>
                    <p className="mt-1 text-sm text-ink-soft">Listed benefit is not an awarded scholarship. Application availability, award and eligibility require provider confirmation.</p>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                        {source.evidenceUrl ? <a href={source.evidenceUrl} className="inline-flex min-h-11 items-center text-sm font-bold text-navy-800 underline">Recorded source</a> : <span className="inline-flex min-h-11 items-center text-sm text-ink-soft">Source link not recorded.</span>}
                        {source.applicationUrl ? <a href={source.applicationUrl} className="inline-flex min-h-11 items-center text-sm font-bold text-navy-800 underline">Recorded application portal</a> : <span className="inline-flex min-h-11 items-center text-sm text-ink-soft">Secure application portal not recorded.</span>}
                        <Link href="/admission-calendar" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-800 underline">Source calendar</Link>
                    </div>
                    {source.checkedOn ? <p className="text-xs text-ink-soft">Source checked {source.checkedOn}</p> : null}
                    {scholarship.sourceNote ? <p className="mt-2 break-words text-sm text-ink-soft">{scholarship.sourceNote}</p> : null}
                </div>
                <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
                    <div className="min-w-0 space-y-4">
                        <SectionCard title="Key details" icon="Award">
                            <KeyValueGrid
                                columns={2}
                                items={[
                                    { label: 'Provider', value: scholarship.provider },
                                    { label: 'Benefit type', value: scholarship.benefitType },
                                    {
                                        label: 'Listed benefit (not awarded)',
                                        value: listedScholarshipAmount(scholarship),
                                    },
                                    { label: 'Listed application opens', value: recordedScholarshipDate(scholarship.applicationStart) },
                                    { label: 'Listed student deadline', value: recordedScholarshipDate(scholarship.applicationDeadline) },
                                    {
                                        label: 'Status',
                                        value: (
                                            <ScholarshipStatus
                                                opening={scholarship.applicationStart ? String(scholarship.applicationStart) : null}
                                                deadline={
                                                    scholarship.applicationDeadline
                                                        ? String(scholarship.applicationDeadline)
                                                        : null
                                                }
                                            />
                                        ),
                                    },
                                    { label: 'Minimum marks', value: scholarship.minPercentage != null && Number.isFinite(scholarship.minPercentage) && scholarship.minPercentage >= 0 && scholarship.minPercentage <= 100 ? `${scholarship.minPercentage}%` : 'Not recorded' },
                                    {
                                        label: 'Family income cap',
                                        value: scholarship.maxFamilyIncome != null && Number.isFinite(scholarship.maxFamilyIncome) && scholarship.maxFamilyIncome >= 0 ? formatCurrency(scholarship.maxFamilyIncome) : 'Not recorded',
                                    },
                                ]}
                            />
                        </SectionCard>

                        {scholarship.detailsHtml ? <SectionCard title="About this scholarship" icon="Info"><RichText html={scholarship.detailsHtml} /></SectionCard> : null}

                        <SectionCard title="Eligibility" icon="ShieldCheck">
                            {scholarship.eligibilityHtml ? <RichText html={scholarship.eligibilityHtml} /> : <p className="text-sm text-ink-soft">Detailed eligibility requirements are not recorded. Confirm the provider’s published rules.</p>}
                            <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                                <div><p className="font-bold text-ink">Listed study levels</p><p className="text-ink-soft">{scholarship.targetLevels?.join(', ') || 'Not recorded'}</p></div>
                                <div><p className="font-bold text-ink">Listed categories</p><p className="text-ink-soft">{scholarship.targetCategories?.join(', ') || 'Not recorded'}</p></div>
                                <div><p className="font-bold text-ink">Listed states</p><p className="text-ink-soft">{targetStates.join(', ') || 'Names not recorded'}{stateIds.size>targetStates.length ? ` · ${stateIds.size-targetStates.length} additional state reference(s); check provider` : ''}</p></div>
                                <div><p className="font-bold text-ink">Other recorded restrictions</p><p className="text-ink-soft">{scholarship.genderRestriction || 'Not recorded'}</p></div>
                            </div>
                            <p className="mt-3 text-xs leading-relaxed text-ink-soft">Missing fields do not imply universal eligibility. Other criteria, course requirements and renewal conditions may apply.</p>
                        </SectionCard>

                        <SectionCard title="Documents required" icon="FileCheck">
                            <ul className="list-disc space-y-1.5 pl-5 text-[12.5px] text-ink-soft">
                                {scholarship.documentsRequired.map((document) => (
                                    <li key={document}>{document}</li>
                                ))}
                            </ul>
                            {!scholarship.documentsRequired.length ? <p className="text-sm text-ink-soft">See the official scheme guidelines for the complete documents required for your application or renewal.</p> : null}
                        </SectionCard>

                        {scholarship.faqs?.length ? (
                            <SectionCard title="FAQs" icon="CircleHelp">
                                <FaqAccordion
                                    faqs={scholarship.faqs.map((f) => ({ question: f.question, answer: f.answer }))}
                                />
                            </SectionCard>
                        ) : null}

                        <CtaBanner
                            title="Need help with the application?"
                            description="Request guidance on eligibility and documents. The provider decides awards and application acceptance."
                            ctaLabel="Get scholarship help"
                            ctaUrl="/book-counselling?type=loan"
                            tone="teal"
                        />
                    </div>

                    <aside className="space-y-4">
                        {related.length > 0 ? (
                            <SectionCard title="Similar scholarships" icon="Award">
                                <ul className="space-y-2">
                                    {related.map((item) => (
                                        <li key={String(item._id)}>
                                            <Link
                                                href={`/scholarships/${item.slug}`}
                                                className="block rounded-[10px] border border-line px-3 py-2 transition-colors hover:border-navy-200 hover:bg-muted/50"
                                            >
                                                <span className="block truncate text-[12.5px] font-bold text-ink">{item.name}</span>
                                                <span className="mt-0.5 block text-[11px] text-ink-soft">
                                                    {verifiedAicteDemoScholarship(item)
                                                        ? `Student deadline: ${AICTE_2026_NSP.studentDeadline}`
                                                        : listedScholarshipAmount(item)}
                                                </span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </SectionCard>
                        ) : null}

                        <SectionCard title="Reduce your loan" icon="Landmark">
                            <p className="text-[12.5px] text-ink-soft">
                                Review confirmed funding separately from potential awards. Loan terms and approval remain subject to lender requirements.
                            </p>
                            <Link href="/education-loans/eligibility" className="link-more mt-2 inline-flex">
                                Check loan eligibility →
                            </Link>
                        </SectionCard>
                    </aside>
                </div>
            </div>
        </>
    );
}

function OfficialAicteScholarship({
    scholarship,
    slug,
}: {
    scholarship: NonNullable<ReturnType<typeof verifiedAicteDemoScholarship>>;
    slug: string;
}) {
    const dates = AICTE_2026_NSP;
    return (
        <>
            <JsonLd data={buildBreadcrumbJsonLd([
                { label: 'Home', href: '/' },
                { label: 'Scholarships', href: '/scholarships' },
                { label: scholarship.title, href: `/scholarships/${slug}` },
            ])} />
            <PageHeader
                eyebrow={`AICTE · AY ${dates.year}`}
                title={scholarship.title}
                description={scholarship.description}
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Scholarships', href: '/scholarships' },
                    { label: scholarship.title },
                ]}
                actions={
                    <a href={dates.studentUrl} className="inline-flex h-10 items-center rounded-[10px] bg-orange px-4 text-[13px] font-bold text-white hover:bg-orange-600">
                        Open official student portal
                    </a>
                }
            />
            <div className="shell space-y-4 py-6">
                <SectionCard title={`Application dates · AY ${dates.year}`} icon="Award">
                    <KeyValueGrid columns={2} items={[
                        { label: 'Applications opened', value: dates.opening },
                        { label: 'Student application deadline', value: dates.studentDeadline },
                        { label: 'Defective application verification', value: dates.defectiveDeadline },
                        { label: 'Institute verification', value: dates.instituteDeadline },
                        { label: 'Higher-level verification (DNO / SNO / MNO)', value: dates.higherVerificationDeadline },
                    ]} />
                    <p className="mt-3 text-[12.5px] text-ink-soft">
                        NSP calendar checked 26 December 2026. The dates after the student deadline are for verification, not new applications.
                        Check the portal for current application availability.
                    </p>
                    <a href={dates.calendarUrl} className="link-more mt-2 inline-flex">See the official scheme calendar</a>
                </SectionCard>
                <SectionCard title="Eligibility, benefit and required documents" icon="ShieldCheck">
                    <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">Listed benefit, not an award</p>
                    <p className="mt-1 text-sm font-semibold text-ink">{scholarship.benefit}</p>
                    <p className="mt-2 text-[12.5px] text-ink-soft">{scholarship.eligibility}</p>
                    <p className="mt-2 text-[12.5px] text-ink-soft">
                        Use the official guidelines for your programme. The degree and diploma schemes are listed separately on the National Scholarship Portal.
                    </p>
                    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[12.5px]">
                        <li><a href={scholarship.degreeUrl} className="link-more">Technical Degree guidelines (PDF)</a></li>
                        <li><a href={scholarship.diplomaUrl} className="link-more">Technical Diploma guidelines (PDF)</a></li>
                    </ul>
                </SectionCard>
            </div>
        </>
    );
}

export const dynamicParams = false;
export async function generateStaticParams() {
    const { publishedParams } = await import('@/services/static-catalog');
    return publishedParams('scholarship');
}
