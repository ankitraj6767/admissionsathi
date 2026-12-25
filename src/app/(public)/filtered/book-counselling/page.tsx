import { Suspense } from 'react';
import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { SectionCard } from '@/components/shared/content-blocks';
import { ReferredBookingForm } from '@/components/counselling/booking-form';
import { Badge } from '@/components/ui/primitives';
import { getAvailableSlots, getCounsellor, getCounsellorDirectory } from '@/services/counselling-public.service';
import { getLayoutSettings } from '@/services/public-layout.service';
import { readString } from '@/services/settings.service';
import { getLeadFormOptions } from '@/services/course-options.service';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';

export const metadata: Metadata = buildMetadata({
    title: 'Request Free Admission Counselling',
    description:
        'Request a free counselling session with Admission Sathi. Get help with course selection, college shortlisting, entrance exams, counselling rounds and education loans.',
    path: '/book-counselling',
});

export default async function BookCounsellingPage({
    searchParams,
}: {
    searchParams: Promise<{
        counsellor?: string;
    }>;
}) {
    const query = await searchParams;

    const [settings, counsellors, { courses, states }, counsellor] = await Promise.all([
        getLayoutSettings(),
        getCounsellorDirectory(),
        getLeadFormOptions(),
        query.counsellor ? getCounsellor(query.counsellor) : null,
    ]);
    const slots = counsellor ? await getAvailableSlots(counsellor) : undefined;
    const supportPhone = readString(settings, 'contact.phone', '');

    return (
        <>
            <JsonLd
                data={buildBreadcrumbJsonLd([
                    { label: 'Home', href: '/' },
                    { label: 'Counselling', href: '/counselling' },
                    { label: 'Book free counselling', href: '/book-counselling' },
                ])}
            />

            <PageHeader
                variant="directory"
                eyebrow="Free admission guidance"
                title="Request your free counselling session"
                description="Choose a topic and preferred time. Submit your contact details to request a session; the team confirms availability separately."
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Counselling', href: '/counselling' },
                    { label: 'Book free counselling' },
                ]}
            />

            <div className="shell py-6">
                <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
                    {query.counsellor && !counsellor ? (
                        <section className="rounded-panel border border-line bg-white p-5">
                            <h2 className="font-extrabold text-navy-900">This counsellor is not available to request</h2>
                            <p className="mt-2 text-sm text-ink-soft">The selected profile may no longer be published. Start a new general request rather than silently changing your preferred counsellor.</p>
                            <Link href="/book-counselling" className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-navy px-4 text-sm font-bold text-white">Start a general request</Link>
                        </section>
                    ) : <Suspense fallback={<div role="status">Loading available times…</div>}>
                        <ReferredBookingForm
                            slots={slots}
                            courses={courses}
                            states={states}
                            consentText={readString(settings, 'legal.consentText', 'I agree to be contacted.')}
                            counsellorSlug={counsellor?.slug}
                            counsellorName={counsellor?.name}
                            sessionMinutes={counsellor?.freeSessionMinutes}
                            sessionModes={counsellor?.sessionModes}
                        />
                    </Suspense>}

                    <aside className="space-y-4">
                        <SectionCard title="Topics you can discuss" icon="BadgeCheck">
                            <ul className="space-y-2 text-[12.5px] text-ink-soft">
                                <li className="flex gap-2">
                                    <span className="text-green">✓</span> Shortlisting by score and budget
                                </li>
                                <li className="flex gap-2">
                                    <span className="text-green">✓</span> Eligibility and document requirements
                                </li>
                                <li className="flex gap-2">
                                    <span className="text-green">✓</span> Counselling round strategy and backup options
                                </li>
                                <li className="flex gap-2">
                                    <span className="text-green">✓</span> Education loan and scholarship guidance
                                </li>
                            </ul>
                        </SectionCard>

                        <SectionCard title="Our counsellors" icon="Users">
                            {counsellors.length === 0 && <p className="text-sm text-ink-soft">No counsellor profiles are listed currently.</p>}
                            <ul className="space-y-2">
                                {counsellors.slice(0, 5).map((item) => (
                                    <li key={String(item._id)}>
                                        <Link
                                            href={`/counsellors/${item.slug}`}
                                            className="block rounded-[10px] border border-line px-3 py-2 transition-colors hover:border-navy-200 hover:bg-muted/50"
                                        >
                                            <span className="flex items-center justify-between gap-2">
                                                <span className="min-w-0 break-words text-[12.5px] font-bold text-ink">{item.name}</span>
                                                {item.rating?.count > 0 && item.rating.average > 0 ? <Badge tone="green">{item.rating.average.toFixed(1)}★</Badge> : null}
                                            </span>
                                            <span className="mt-0.5 block break-words text-[11px] text-ink-soft">
                                                {[item.designation, typeof item.experienceYears === 'number' && item.experienceYears > 0 ? `${item.experienceYears}+ yrs` : null].filter(Boolean).join(' • ')}
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                            <Link href="/counsellors" className="link-more mt-3 inline-flex">
                                View all counsellors →
                            </Link>
                        </SectionCard>

                        <SectionCard title="Need more help?" icon="Phone">
                            {supportPhone ? (
                                <a href={`tel:${supportPhone.replace(/[^+\d]/g, '')}`} className="block text-base font-extrabold text-navy-700">{supportPhone}</a>
                            ) : null}
                            <Link href="/contact" className="mt-2 inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700 hover:bg-muted">
                                Contact the team
                            </Link>
                        </SectionCard>
                    </aside>
                </div>
            </div>
        </>
    );
}
