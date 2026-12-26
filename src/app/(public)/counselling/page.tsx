import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { CtaBanner, FaqAccordion, SectionCard } from '@/components/shared/content-blocks';
import { CounsellorSummaryCard } from '@/components/counselling/counsellor-summary-card';
import { toCounsellorSummary } from '@/lib/counselling/public-profile';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import { IconTile } from '@/components/ui/primitives';
import { getCounsellorDirectory } from '@/services/counselling-public.service';
import { listFaqs } from '@/db/repositories/content.repository';
import { COUNSELLING_TYPES } from '@/schemas/counselling.schema';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildFaqJsonLd } from '@/lib/seo/json-ld';

export const metadata: Metadata = buildMetadata({
    title: 'Admission & Career Counselling — Free Expert Guidance',
    description:
        'Free one-to-one counselling for course selection, college shortlisting, entrance exam planning, counselling rounds and education loans.',
    path: '/counselling',
});

const LIFECYCLE = [
    { step: 'Request received', detail: 'Submit your preferred topic, time and contact details with consent.' },
    { step: 'Staff review', detail: 'The team reviews the request and may contact you about your goals.' },
    { step: 'Explore requirements', detail: 'Discuss your preferences and check the official eligibility requirements.' },
    { step: 'Separate confirmation', detail: 'The team confirms a time and mode if available. A request is not a reserved appointment.' },
    { step: 'Shortlist & plan', detail: 'If a session is confirmed, discuss options and next steps for application research.' },
    { step: 'Verify with issuers', detail: 'Confirm deadlines, fees, eligibility and allotment with the official institution or authority.' },
];

const TYPE_LINKS: Record<string, string> = {
    career: '/career-counselling',
    college: '/college-counselling',
    course: '/course-counselling',
    loan: '/education-loans',
    general: '/book-counselling',
};

export default async function CounsellingPage() {
    const [directory, faqs] = await Promise.all([
        withHealthyReads(getCounsellorDirectory).then(counsellors=>({counsellors,unavailable:false})).catch(error=>{
            if(!(error instanceof UncacheableRead))throw error;
            return {counsellors:error.getFallback() as Awaited<ReturnType<typeof getCounsellorDirectory>>,unavailable:true};
        }),
        listFaqs('global', undefined, 8),
    ]);

    const faqJson = buildFaqJsonLd(faqs.map((f) => ({ question: f.question, answer: f.answerHtml })));

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Counselling', href: '/counselling' },
                    ]),
                    ...(faqJson ? [faqJson] : []),
                ]}
            />

            <PageHeader
                eyebrow="Counselling"
                title="Expert admission counselling — free"
                description="Request guidance on programme research, college shortlists and application steps. The team confirms appointment availability separately; admission decisions remain with the official institutions and authorities."
                breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Counselling' }]}
                actions={
                    <Link
                        href="/book-counselling"
                        className="inline-flex min-h-11 items-center rounded-[10px] bg-orange px-4 text-[13px] font-bold text-white hover:bg-orange-600"
                    >
                        Request free counselling
                    </Link>
                }
            />

            <div className="shell space-y-4 py-6">
                <SectionCard title="Choose the type of counselling" icon="Compass">
                    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {COUNSELLING_TYPES.map((type) => (
                            <li key={type.value}>
                                <Link
                                    href={TYPE_LINKS[type.value] ?? '/book-counselling'}
                                    className="flex h-full flex-col rounded-panel border border-line p-4 transition-all hover:-translate-y-0.5 hover:border-navy-200 hover:shadow-card"
                                >
                                    <IconTile
                                        icon={
                                            type.value === 'career'
                                                ? 'Compass'
                                                : type.value === 'college'
                                                    ? 'Building2'
                                                    : type.value === 'course'
                                                        ? 'BookOpen'
                                                        : type.value === 'loan'
                                                            ? 'Landmark'
                                                            : 'Headphones'
                                        }
                                        tone={type.value === 'loan' ? 'green' : 'navy'}
                                    />
                                    <p className="mt-2.5 text-[13.5px] font-extrabold text-ink">{type.label}</p>
                                    <p className="mt-0.5 text-[12px] text-ink-soft">{type.description}</p>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </SectionCard>

                <SectionCard title="How counselling works" icon="Route">
                    <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {LIFECYCLE.map((item, index) => (
                            <li key={item.step} className="rounded-[12px] border border-line p-3.5">
                                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-navy text-[11.5px] font-bold text-white">
                                    {index + 1}
                                </span>
                                <p className="mt-2 text-[13px] font-bold text-ink">{item.step}</p>
                                <p className="mt-0.5 text-[11.5px] text-ink-soft">{item.detail}</p>
                            </li>
                        ))}
                    </ol>
                </SectionCard>

                <SectionCard
                    title="Meet our counsellors"
                    icon="Users"
                    actions={
                        <Link href="/counsellors" className="link-more">
                            View directory →
                        </Link>
                    }
                >
                    {directory.unavailable&&<p role="status" className="mb-3 text-sm text-ink-soft">Some listed profiles could not be loaded. This does not establish availability.</p>}
                    {!directory.unavailable&&directory.counsellors.length===0&&<p className="text-sm text-ink-soft">No counsellor profiles are listed in this view. General guidance requests remain separate.</p>}
                    <ul className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {directory.counsellors.slice(0,6).map(counsellor=><li key={counsellor.slug} className="min-w-0"><CounsellorSummaryCard profile={toCounsellorSummary(counsellor)}/></li>)}
                    </ul>
                </SectionCard>

                {faqs.length > 0 ? (
                    <SectionCard title="Counselling FAQs" icon="CircleHelp">
                        <FaqAccordion faqs={faqs.map((f) => ({ question: f.question, answer: f.answerHtml }))} />
                    </SectionCard>
                ) : null}

                <CtaBanner
                    title="Ready when you are"
                    description="Choose a preferred time and submit a request. The team confirms availability and next steps separately; no response time or admission is guaranteed."
                    ctaLabel="Request free counselling"
                    ctaUrl="/book-counselling"
                />
            </div>
        </>
    );
}
