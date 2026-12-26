import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import { KeyValueGrid, SectionCard } from '@/components/shared/content-blocks';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { NamedCounsellorUnavailable } from '@/components/counselling/named-counsellor-unavailable';
import { counsellorRequestState, recordedCounsellorExperience, recordedCounsellorRating, recordedLabels, supportedCounsellorModes } from '@/lib/counselling/public-profile';
import { recordedGuideAmount } from '@/components/shared/guide-content';
import { BookingForm } from '@/components/counselling/booking-form';
import { Badge } from '@/components/ui/primitives';
import { getAvailableSlots, getCounsellor } from '@/services/counselling-public.service';
import { getLayoutSettings } from '@/services/public-layout.service';
import { readString } from '@/services/settings.service';
import { getLeadFormOptions } from '@/services/course-options.service';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const counsellor = await getCounsellor(slug);
    if (!counsellor) {
        return buildMetadata({ title: 'Counsellor not found', path: `/counsellors/${slug}`, noIndex: true });
    }
    return buildMetadata({
        title: counsellor.seo?.title ?? `${counsellor.name} — ${counsellor.designation ?? 'Counsellor'}`,
        description:
            counsellor.seo?.description ??
            `Review the listed profile of ${counsellor.name}. Request a preferred counselling time where supported; staff confirm availability separately.`,
        path: `/counsellors/${counsellor.slug}`,
    });
}

export default async function CounsellorProfilePage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const counsellor = await getCounsellor(slug);
    if (!counsellor) notFound();

    const requestState=counsellorRequestState(counsellor);
    const modes=supportedCounsellorModes(counsellor);
    const slots=requestState==='request-preferences'?await getAvailableSlots(counsellor):[];
    const canRequest=requestState==='request-preferences'&&slots.length>0;
    const [settings,formOptions]=canRequest?await Promise.all([getLayoutSettings(),getLeadFormOptions()]):[null,null] as const;
    const specializations=recordedLabels(counsellor.specializations),languages=recordedLabels(counsellor.languages),qualifications=recordedLabels(counsellor.qualifications);

    return (
        <>
            <JsonLd
                data={buildBreadcrumbJsonLd([
                    { label: 'Home', href: '/' },
                    { label: 'Counsellors', href: '/counsellors' },
                    { label: counsellor.name, href: `/counsellors/${counsellor.slug}` },
                ])}
            />

            <PageHeader
                variant="directory"
                eyebrow={counsellor.designation||'Counsellor profile'}
                title={counsellor.name}
                description={counsellor.bio||'Listed counsellor profile. Review recorded details before requesting a preferred time.'}
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Counsellors', href: '/counsellors' },
                    { label: counsellor.name },
                ]}
            />

            <div className="shell py-6">
                <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
                    <div className="order-2 min-w-0 space-y-4 lg:order-1">
                        <SectionCard title="Profile" icon="UserCheck">
                            <KeyValueGrid
                                columns={4}
                                items={[
                                    { label: 'Experience', value: recordedCounsellorExperience(counsellor.experienceYears) },
                                    { label: 'Profile rating', value: recordedCounsellorRating(counsellor.rating) },
                                    { label: 'Recorded completed sessions', value: Number.isSafeInteger(counsellor.completedSessions)&&counsellor.completedSessions>=0?counsellor.completedSessions:'Not reported' },
                                    { label: 'Recorded session length', value: Number.isInteger(counsellor.freeSessionMinutes)&&counsellor.freeSessionMinutes>=5&&counsellor.freeSessionMinutes<=240?`${counsellor.freeSessionMinutes} minutes`:'Not reported' },
                                ]}
                            />
                            <p className="mt-3 text-xs leading-relaxed text-ink-soft">Profile figures are recorded information. Staff confirm availability, duration and session details separately.</p>
                        </SectionCard>

                        <SectionCard title="Specialisations" icon="ListChecks">
                            <div className="flex flex-wrap gap-1.5">
                                {specializations.length===0&&<p className="text-sm text-ink-soft">Specialisations not recorded.</p>}
                                {specializations.map((item) => (
                                    <Badge key={item} tone="navy" size="lg">
                                        {item}
                                    </Badge>
                                ))}
                            </div>
                        </SectionCard>

                        <SectionCard title="Languages & qualifications" icon="Globe">
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-soft">Languages</p>
                                    <div className="flex flex-wrap gap-1.5">
                                        {languages.length===0&&<p className="text-sm text-ink-soft">Languages not recorded.</p>}
                                        {languages.map((language) => (
                                            <Badge key={language} tone="neutral" size="lg">
                                                {language}
                                            </Badge>
                                        ))}
                                    </div>
                                </div>
                                <div>
                                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-soft">
                                        Qualifications
                                    </p>
                                    <ul className="list-disc space-y-1 pl-5 text-[12.5px] text-ink-soft">
                                        {qualifications.length===0&&<li>Qualifications not recorded.</li>}
                                        {qualifications.map((qualification) => (
                                            <li key={qualification}>{qualification}</li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        </SectionCard>

                        <SectionCard title="Session modes" icon="Video">
                            <div className="flex flex-wrap gap-1.5">
                                {modes.length===0&&<p className="text-sm text-ink-soft">Supported request modes not recorded.</p>}
                                {modes.map((mode) => (
                                    <Badge key={mode} tone="teal" size="lg">
                                        {mode}
                                    </Badge>
                                ))}
                            </div>
                            {typeof counsellor.paidSessionFee==='number'&&Number.isFinite(counsellor.paidSessionFee)&&counsellor.paidSessionFee>=0&&Number.isInteger(counsellor.paidSessionMinutes)&&(counsellor.paidSessionMinutes??0)>0?(
                                <p className="mt-3 text-sm leading-relaxed text-ink-soft">Recorded extended-session fee: {recordedGuideAmount(counsellor.paidSessionFee,'INR')} for {counsellor.paidSessionMinutes} minutes. Confirm current terms with the team; this request does not purchase a paid session.</p>
                            ):null}
                        </SectionCard>
                    </div>

                    <div className="order-1 min-w-0 lg:order-2">
                        {canRequest&&settings&&formOptions?<BookingForm
                            slots={slots}
                            courses={formOptions.courses}
                            states={formOptions.states}
                            consentText={readString(settings,'legal.consentText','I agree to be contacted.')}
                            counsellorSlug={counsellor.slug}
                            counsellorName={counsellor.name}
                            sessionMinutes={counsellor.freeSessionMinutes}
                            sessionModes={modes}
                        />:<NamedCounsellorUnavailable name={counsellor.name}
                            reason={requestState==='request-preferences'?'no-times':requestState}
                            retryHref={requestState==='request-preferences'?`/counsellors/${counsellor.slug}`:undefined}/>}
                        <p className="mt-3 text-center text-xs text-ink-soft">Explore other <Link href="/counsellors" className="font-semibold text-navy-700 underline">listed counsellor profiles</Link>.</p>
                    </div>
                </div>
            </div>
        </>
    );
}
