import { Suspense } from 'react';
import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { SectionCard } from '@/components/shared/content-blocks';
import { ReferredBookingForm } from '@/components/counselling/booking-form';
import { NamedCounsellorUnavailable } from '@/components/counselling/named-counsellor-unavailable';
import { counsellorRequestState, namedCounsellorParam, recordedCounsellorExperience, recordedCounsellorRating, supportedCounsellorModes } from '@/lib/counselling/public-profile';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import { publicPhone } from '@/lib/public-settings';
import { COUNSELLING_TYPES } from '@/schemas/counselling.schema';
import { getAvailableSlots, getPreferredCounsellor, getCounsellorDirectory } from '@/services/counselling-public.service';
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
        counsellor?: string|string[];
        type?: string|string[]; college?: string|string[]; course?: string|string[]; exam?: string|string[];
    }>;
}) {
    const query = await searchParams;
    const preferred=namedCounsellorParam(query.counsellor);
    const context=new URLSearchParams();
    if(typeof query.type==='string'&&COUNSELLING_TYPES.some(item=>item.value===query.type))context.set('type',query.type);
    for(const key of ['college','course','exam'] as const){
        const value=query[key];
        if(typeof value==='string'&&/^[a-z0-9][a-z0-9-]{0,139}$/.test(value))context.set(key,value);
    }
    const generalHref='/book-counselling'+(context.size?'?'+context.toString():'');
    const [settings,directory,preferredRead]=await Promise.all([
        getLayoutSettings(),
        withHealthyReads(getCounsellorDirectory).then(counsellors=>({counsellors,unavailable:false})).catch(error=>{
            if(!(error instanceof UncacheableRead))throw error;
            return {counsellors:error.getFallback() as Awaited<ReturnType<typeof getCounsellorDirectory>>,unavailable:true};
        }),
        preferred.slug?withHealthyReads(()=>getPreferredCounsellor(preferred.slug!)).then(counsellor=>({counsellor,unavailable:false})).catch(error=>{
            if(!(error instanceof UncacheableRead))throw error;
            return {counsellor:null,unavailable:true};
        }):Promise.resolve({counsellor:null,unavailable:false}),
    ]);
    const counsellor=preferredRead.counsellor;
    const state=counsellor?counsellorRequestState(counsellor):null;
    const slots=counsellor&&state==='request-preferences'?await getAvailableSlots(counsellor):undefined;
    const namedUnavailable=preferred.requested&&(!counsellor||state!=='request-preferences'||!slots?.length);
    const formOptions=namedUnavailable?null:await getLeadFormOptions();
    const supportPhone=publicPhone(readString(settings,'contact.phone',''));

    return (
        <>
            <JsonLd
                data={buildBreadcrumbJsonLd([
                    { label: 'Home', href: '/' },
                    { label: 'Counselling', href: '/counselling' },
                    { label: 'Request free counselling', href: '/book-counselling' },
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
                    { label: 'Request free counselling' },
                ]}
            />

            <div className="shell py-6">
                <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
                    {namedUnavailable||!formOptions?<NamedCounsellorUnavailable name={counsellor?.name}
                        reason={preferredRead.unavailable?'unavailable':!counsellor?'missing':state==='not-accepting'?'not-accepting':state==='request-options-unknown'?'request-options-unknown':'no-times'}
                        generalHref={generalHref}
                        retryHref={preferred.slug?generalHref+(context.size?'&':'?')+'counsellor='+encodeURIComponent(preferred.slug):undefined}/>
                    : <Suspense fallback={<div role="status">Loading preferred request times…</div>}>
                        <ReferredBookingForm
                            slots={slots}
                            courses={formOptions.courses}
                            states={formOptions.states}
                            consentText={readString(settings,'legal.consentText','I agree to be contacted.')}
                            counsellorSlug={counsellor?.slug}
                            counsellorName={counsellor?.name}
                            sessionMinutes={counsellor?.freeSessionMinutes}
                            sessionModes={counsellor?supportedCounsellorModes(counsellor):undefined}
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
                            {directory.unavailable&&<p role="status" className="text-sm text-ink-soft">Some profiles could not be loaded.</p>}
                            {!directory.unavailable&&directory.counsellors.length===0&&<p className="text-sm text-ink-soft">No counsellor profiles are listed currently.</p>}
                            <ul className="space-y-2">
                                {directory.counsellors.slice(0,5).map(item=>(
                                    <li key={item.slug}>
                                        <Link
                                            href={`/counsellors/${item.slug}`}
                                            className="block rounded-[10px] border border-line px-3 py-2 transition-colors hover:border-navy-200 hover:bg-muted/50"
                                        >
                                            <span className="flex items-center justify-between gap-2">
                                                <span className="min-w-0 break-words text-[12.5px] font-bold text-ink">{item.name}</span>
                                                <span className="text-xs text-ink-soft">{counsellorRequestState(item)==='request-preferences'?'Named requests supported':'Named requests not confirmed'}</span>
                                            </span>
                                            <span className="mt-0.5 block break-words text-[11px] text-ink-soft">
                                                {[item.designation, recordedCounsellorExperience(item.experienceYears), recordedCounsellorRating(item.rating)].filter(Boolean).join(' · ')}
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
