import { safeWebUrl } from '@/lib/url';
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
import { Badge } from '@/components/ui/primitives';
import { ScholarshipStatus } from '@/components/scholarships/scholarship-status';
import { getScholarship } from '@/services/finance.service';
import { formatCompactINR, formatCurrency, formatDate } from '@/lib/utils';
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
    const detail = await getScholarship(slug);
    if (!detail) notFound();

    const { scholarship, related } = detail;
    const verified = verifiedAicteDemoScholarship(scholarship);
    if (verified) return <OfficialAicteScholarship scholarship={verified} slug={scholarship.slug} />;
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
                    safeWebUrl(scholarship.applicationUrl) ? (
                        <a
                            href={safeWebUrl(scholarship.applicationUrl) ?? undefined}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                            className="inline-flex h-10 items-center rounded-[10px] bg-orange px-4 text-[13px] font-bold text-white hover:bg-orange-600"
                        >
                            Check official application portal
                        </a>
                    ) : undefined
                }
            />

            <div className="shell py-6">
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
                    <div className="space-y-4">
                        <SectionCard title="Key details" icon="Award">
                            <KeyValueGrid
                                columns={4}
                                items={[
                                    { label: 'Provider', value: scholarship.provider },
                                    { label: 'Benefit type', value: scholarship.benefitType },
                                    {
                                        label: 'Amount',
                                        value: scholarship.amountNote ?? (scholarship.amountMax != null
                                            ? scholarship.amountMin != null && scholarship.amountMin !== scholarship.amountMax
                                                ? `${formatCurrency(scholarship.amountMin)} – ${formatCurrency(scholarship.amountMax)}`
                                                : scholarship.amountMin == null ? `Up to ${formatCurrency(scholarship.amountMax)}` : formatCurrency(scholarship.amountMax)
                                            : 'See official guidelines'),
                                    },
                                    { label: 'Listed application opens', value: scholarship.applicationStart ? formatDate(scholarship.applicationStart) : 'Check official portal' },
                                    { label: 'Listed student deadline', value: scholarship.applicationDeadline ? formatDate(scholarship.applicationDeadline) : 'Check official portal' },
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
                                    { label: 'Minimum marks', value: scholarship.minPercentage ? `${scholarship.minPercentage}%` : '—' },
                                    {
                                        label: 'Family income cap',
                                        value: scholarship.maxFamilyIncome ? formatCompactINR(scholarship.maxFamilyIncome) : '—',
                                    },
                                ]}
                            />
                        </SectionCard>

                        <SectionCard title="About this scholarship" icon="Info">
                            <RichText html={scholarship.detailsHtml} />
                        </SectionCard>

                        <SectionCard title="Eligibility" icon="ShieldCheck">
                            <RichText html={scholarship.eligibilityHtml} />
                            <div className="mt-3 flex flex-wrap gap-1.5">
                                {scholarship.targetLevels.map((level) => (
                                    <Badge key={level} tone="navy" size="lg">
                                        {level}
                                    </Badge>
                                ))}
                                {scholarship.targetCategories.map((category) => (
                                    <Badge key={category} tone="purple" size="lg">
                                        {category}
                                    </Badge>
                                ))}
                            </div>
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
                            description="Counsellors check your eligibility and document set before you submit."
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
                                                        : (item.amountNote ?? (item.amountMax ? `Up to ${formatCompactINR(item.amountMax)}` : item.benefitType))}
                                                </span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </SectionCard>
                        ) : null}

                        <SectionCard title="Reduce your loan" icon="Landmark">
                            <p className="text-[12.5px] text-ink-soft">
                                Every scholarship you win is a loan you do not have to repay. Check your loan eligibility only
                                after applying for scholarships.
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
                    <p className="text-sm font-semibold text-ink">{scholarship.benefit}</p>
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
