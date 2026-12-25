'use client';

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useSearchParams } from 'next/navigation';
import { pooledSlots } from '@/lib/pooled-slots';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PrivateReceiptReference } from '@/components/forms/private-receipt-reference';
import { useForm, useWatch, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarCheck, CheckCircle2 } from 'lucide-react';
import {
    COUNSELLING_TYPES,
    bookingFormSchema,
    type BookingFormValues,
} from '@/schemas/counselling.schema';
import { createBookingAction, type BookingSuccess } from '@/actions/counselling.actions';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/field';
import { cn } from '@/lib/utils';
import { bookingStatus, dashboardWebLink } from '@/lib/dashboard-presentation';
import { track } from '@/lib/analytics/client';
import { ANALYTICS_EVENTS } from '@/lib/analytics/events';
import type { SelectOption } from '@/types/common';
import type { SlotOption } from '@/services/counselling-public.service';

export interface BookingFormProps {
    slots: SlotOption[];
    courses: SelectOption[];
    states: SelectOption[];
    consentText: string;
    counsellorSlug?: string;
    counsellorName?: string;
    sessionMinutes?: number;
    sessionModes?: string[];
    defaultType?: BookingFormValues['type'];
    collegeSlug?: string;
    examSlug?: string;
    courseSlug?: string;
}

const subscribe = (refresh: () => void) => {
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
};
const readSlots = () => pooledSlots();
const noBuildSlots = () => null;

type PublicProps = Omit<BookingFormProps, 'slots'> & { slots?: SlotOption[] };

/** The generic form can read its referral context without rendering a new page per college. */
export function ReferredBookingForm(props: PublicProps) {
    const query = useSearchParams();
    const slug = (value: string | null) => value && /^[a-z0-9][a-z0-9-]{0,139}$/.test(value) ? value : undefined;
    const type = COUNSELLING_TYPES.find(item => item.value === query.get('type'))?.value ?? 'general';
    return <PublicBookingForm
        key={query.toString()}
        {...props}
        defaultType={type}
        collegeSlug={slug(query.get('college'))}
        courseSlug={slug(query.get('course'))}
        examSlug={slug(query.get('exam'))}
    />;
}

/** Only named counsellors need a live database calendar. */
export function PublicBookingForm({ slots, ...props }: PublicProps) {
    const pooled = useSyncExternalStore(subscribe, readSlots, noBuildSlots);
    const options = slots ?? pooled;
    if (!options) return <div role="status">Loading preferred request times…</div>;
    return <BookingForm {...props} slots={options} />;
}

/** Booking form with a slot picker; creates a real booking + CRM lead. */
export function BookingForm({
    slots,
    courses,
    states,
    consentText,
    counsellorSlug,
    counsellorName,
    sessionMinutes,
    sessionModes,
    defaultType = 'general',
    collegeSlug,
    examSlug,
    courseSlug,
}: BookingFormProps) {
    const modeOptions = ([
        { label: 'Video call', value: 'Video Call' },
        { label: 'Phone call', value: 'Phone Call' },
    ] as const).filter(option => !counsellorSlug || !sessionModes?.length || sessionModes.includes(option.value));
    const id = useId();
    const successRef = useRef<HTMLDivElement>(null);
    const errorRef = useRef<HTMLParagraphElement>(null);
    const slotRef = useRef<HTMLButtonElement>(null);
    const [success, setSuccess] = useState<BookingSuccess | null>(null);
    const [serverError, setServerError] = useState<string | null>(null);
    useEffect(() => { if (success) successRef.current?.focus(); }, [success]);
    useEffect(() => { if (serverError) errorRef.current?.focus(); }, [serverError]);
    const idempotencyKey = useRef<string | null>(null);

    const grouped = useMemo(() => {
        const map = new Map<string, SlotOption[]>();
        slots.forEach((slot) => map.set(slot.dayLabel, [...(map.get(slot.dayLabel) ?? []), slot]));
        return Array.from(map.entries());
    }, [slots]);

    const {
        register,
        handleSubmit,
        control,
        setFocus,
        setValue,
        setError,
        clearErrors,
        formState: { errors, isSubmitting },
    } = useForm<BookingFormValues>({
        resolver: zodResolver(bookingFormSchema),
        shouldFocusError: false,
        defaultValues: {
            counsellorSlug: counsellorSlug ?? '',
            type: defaultType,
            mode: modeOptions[0]?.value ?? 'Video Call',
            name: '',
            phone: '',
            email: '',
            stateId: '',
            courseInterest: courseSlug ?? '',
            collegeSlug: collegeSlug ?? '',
            examSlug: examSlug ?? '',
            scheduledAt: '',
            consent: false,
            idempotencyKey: 'client-pending',
            website: '',
        },
    });

    const selectedSlot = useWatch({ control, name: 'scheduledAt' });
    const selectedType = useWatch({ control, name: 'type' });

    const validSelection = slots.some((slot) => slot.iso === selectedSlot);
    const fieldId = (name: string) => `${id}-${name}`;
    const errId = (name: string) => `${fieldId(name)}-error`;

    const onInvalid = (invalid: FieldErrors<BookingFormValues>) => {
        if (invalid.scheduledAt) { slotRef.current?.focus(); return; }
        const first = (['type', 'name', 'phone', 'email', 'mode', 'courseInterest', 'stateId', 'message', 'consent'] as const).find((field) => invalid[field]);
        if (first) setFocus(first);
        else setServerError('Some request details are invalid. Reload the form and try again.');

    };

    const onSubmit = async (values: BookingFormValues) => {
        setServerError(null);
        if (!modeOptions.some(option => option.value === values.mode)) {
            setError('mode', { message: 'Choose an offered session mode.' });
            setFocus('mode');
            return;
        }
        if (!slots.some((slot) => slot.iso === values.scheduledAt) || Date.parse(values.scheduledAt) <= Date.now()) {
            setError('scheduledAt', { message: 'Choose a future time from the current list.' });
            slotRef.current?.focus();
            return;
        }
        let result: Awaited<ReturnType<typeof createBookingAction>>;
        try {
            idempotencyKey.current ??= 'bk_' + crypto.randomUUID();
            result = await createBookingAction({ ...values, idempotencyKey: idempotencyKey.current });
        } catch {
            setServerError('Unable to confirm receipt. Please try again with the same details.');
            return;
        }
        if (result.ok) {
            setSuccess(result.data);
            track({
                name: ANALYTICS_EVENTS.bookingCreated,
                properties: { type: values.type ?? 'general' },
            });
            return;
        }
        if (result.fieldErrors) {
            Object.entries(result.fieldErrors).forEach(([field, messages]) =>
                setError(field as keyof BookingFormValues, { message: messages[0] }),
            );
        }
        setServerError(result.error);
    };

    if (success) {
        const status = (success as BookingSuccess & { status?: string }).status ?? 'requested';
        const confirmed = status === 'confirmed' || status === 'rescheduled';
        const requested = status === 'requested';
        const candidate = confirmed ? dashboardWebLink(success.meetingLink) : null;
        const meetingLink = candidate && candidate.startsWith('https://') && !/(^|\.)example\.(org|com|net)$/i.test(new URL(candidate).hostname) ? candidate : null;
        return (
            <div ref={successRef} tabIndex={-1} role="status" className="rounded-panel border border-green/30 bg-green-50 p-5 text-center">
                <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-white text-green">
                    <CheckCircle2 className="h-6 w-6" aria-hidden />
                </span>
                <h2 className="mt-3 text-[17px] font-extrabold text-navy-800">{requested ? 'Booking request received' : `Booking status: ${bookingStatus(status).label}`}</h2>
                <p className="mt-1 text-[13px] text-ink-soft">
                    {requested ? 'Requested time: ' : 'Recorded time: '}{new Date(success.scheduledAt).toLocaleString('en-IN', {
                        dateStyle: 'full',
                        timeStyle: 'short',
                        timeZone: 'Asia/Kolkata',
                    })}
                     IST
                </p>
                <p className="mt-2 text-sm text-ink-soft">{requested ? (success.counsellorName ? `Preferred counsellor: ${success.counsellorName}. ` : 'Counsellor assignment is pending. ') + 'Keep your reference. The requested time and session details are subject to confirmation.' : success.counsellorName ? `Counsellor: ${success.counsellorName}.` : 'Keep your reference to check this booking.'}</p>
                <PrivateReceiptReference reference={success.reference} />
                {meetingLink ? (
                    <a
                        href={meetingLink}
                        className="mt-3 inline-flex h-10 items-center rounded-[10px] bg-navy px-4 text-[13px] font-bold text-white"
                    >
                        Open meeting link
                    </a>
                ) : null}
                <p className="mt-3 text-[12px] text-ink-soft">
                    If you booked while signed in, track this request in{' '}
                    <Link href="/dashboard/bookings" className="font-semibold text-navy-600 hover:text-orange">
                        your dashboard
                    </Link>
                    . Guest requests are not automatically linked to a later account. For receipt or meeting-detail help, use the <Link href="/contact" className="font-semibold text-navy-600 underline">official contact page</Link> with your reference and the contact details used. Keep your reference private; the reference alone is not verification.
                </p>
            </div>
        );
    }

    return (
        <form
            onSubmit={(event) => { void handleSubmit(onSubmit, onInvalid)(event); }} aria-busy={isSubmitting}
            className="min-w-0 rounded-panel border border-line bg-white p-4 shadow-card md:p-6"
            noValidate
        >
            <h2 className="mb-1 text-[16px] font-extrabold text-navy-800">
                {counsellorName ? `Request a session with ${counsellorName}` : 'Request a free counselling session'}
            </h2>
            <p className="mb-4 text-[12.5px] text-ink-soft">
                {sessionMinutes ? `${sessionMinutes} minutes · ` : ''}No session fee. Select your topic, preferred time and contact details. Required fields are marked *.
            </p>

            <input type="hidden" {...register('counsellorSlug')} />
            <input type="hidden" {...register('collegeSlug')} />
            <input type="hidden" {...register('examSlug')} />
            <input type="hidden" {...register('scheduledAt')} />

            <fieldset className="mb-5 min-w-0">
                <legend className="mb-2 text-[12px] font-bold uppercase tracking-wide text-ink-soft">
                    1. What do you need help with?
                </legend>
                <div className="grid gap-2 sm:grid-cols-3">
                    {COUNSELLING_TYPES.map((type) => (
                        <label
                            key={type.value}
                            className={cn(
                                'cursor-pointer rounded-[10px] border px-3 py-2.5 text-[12.5px] transition-colors focus-within:ring-2 focus-within:ring-navy-300',
                                selectedType === type.value
                                    ? 'border-orange bg-orange-50 text-orange-700'
                                    : 'border-line hover:border-navy-200',
                            )}
                        >
                            <input type="radio" value={type.value} className="sr-only" {...register('type')} />
                            <span className="block font-bold">{type.label}</span>
                            <span className="block text-[10.5px] text-ink-soft">{type.description}</span>
                        </label>
                    ))}
                </div>
            </fieldset>

            <fieldset className="mb-5 min-w-0">
                <legend className="mb-2 text-[12px] font-bold uppercase tracking-wide text-ink-soft">
                    2. Choose a preferred time (IST) *
                </legend>
                <p id={fieldId('slot-hint')} className="mb-2 text-xs leading-relaxed text-ink-soft">{counsellorSlug ? 'These preferred times are based on the counsellor’s configured hours and recorded reservations, subject to change. The request does not reserve a slot.' : 'These are suggested request times, not live counsellor availability.'} All times are India Standard Time (UTC+5:30).</p>
                {grouped.length === 0 ? (
                    <p className="rounded-[10px] border border-orange-100 bg-orange-50 px-3 py-2 text-[12px] text-orange-700">
                        No requestable times are listed right now. Choose another counsellor or contact the team to ask about availability.
                        <Link href={counsellorSlug ? '/book-counselling' : '/contact'} className="font-bold underline">{counsellorSlug ? 'View general request times' : 'Contact the team'}</Link>
                    </p>
                ) : (
                    <div className="max-h-[20rem] space-y-3 overflow-y-auto rounded-xl border border-line p-3" role="group" aria-label="Preferred time choices" aria-describedby={fieldId('slot-hint')}>
                        {grouped.map(([day, daySlots], dayIndex) => (
                            <div key={day}>
                                <p className="mb-1.5 text-[11.5px] font-bold text-ink">{day}</p>
                                <div className="flex flex-wrap gap-1.5">
                                    {daySlots.map((slot, slotIndex) => (
                                        <button
                                            key={slot.iso}
                                            ref={dayIndex === 0 && slotIndex === 0 ? slotRef : undefined}
                                            type="button"
                                            onClick={() => { setValue('scheduledAt', slot.iso, { shouldValidate: true, shouldDirty: true }); clearErrors('scheduledAt'); }}
                                            aria-label={`${day} at ${slot.label} IST`}
                                            aria-describedby={errors.scheduledAt ? errId('scheduledAt') : undefined}
                                            aria-pressed={validSelection && selectedSlot === slot.iso}
                                            className={cn(
                                                'min-h-11 rounded-[9px] border px-3 text-[12px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-navy-300',
                                                selectedSlot === slot.iso
                                                    ? 'border-navy bg-navy text-white'
                                                    : 'border-line bg-white text-ink hover:border-navy-200',
                                            )}
                                        >
                                            {slot.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
                {errors.scheduledAt ? (
                    <p id={errId('scheduledAt')} role="alert" className="mt-1.5 text-[11.5px] font-semibold text-red-alert">
                        {errors.scheduledAt.message}
                    </p>
                ) : null}
            </fieldset>

            <h3 className="mb-2 text-sm font-extrabold text-navy-800">3. Your contact details</h3>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                <Field label="Your name" htmlFor={fieldId('name')} required error={errors.name?.message}>
                    <Input id={fieldId('name')} autoComplete="name" required invalid={Boolean(errors.name)} aria-describedby={errors.name ? errId('name') : undefined} {...register('name')} />
                </Field>
                <Field label="Mobile number" htmlFor={fieldId('phone')} required error={errors.phone?.message}>
                    <Input
                        id={fieldId('phone')}
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel" required
                        invalid={Boolean(errors.phone)}
                        aria-describedby={errors.phone ? errId('phone') : undefined} {...register('phone')}
                    />
                </Field>
                <Field label="Email (optional)" htmlFor={fieldId('email')} error={errors.email?.message}>
                    <Input id={fieldId('email')} type="email" autoComplete="email" invalid={Boolean(errors.email)} aria-describedby={errors.email ? errId('email') : undefined} {...register('email')} />
                </Field>
                <Field label="Mode" htmlFor={fieldId('mode')} error={errors.mode?.message}>
                    <Select
                        id={fieldId('mode')}
                        options={modeOptions}
                        disabled={modeOptions.length === 0}
                        placeholder={modeOptions.length === 0 ? 'No supported session mode listed' : undefined}
                        aria-describedby={errors.mode ? errId('mode') : undefined} {...register('mode')}
                    />
                </Field>
                <Field label="Course of interest (optional)" htmlFor={fieldId('course')} error={errors.courseInterest?.message}>
                    <Select
                        id={fieldId('course')}
                        placeholder={courses.length ? "Select a course" : "No courses listed"}
                        options={[...(courseSlug && !courses.some((c) => c.value === courseSlug) ? [{ label: `Referred course: ${courseSlug}`, value: courseSlug }] : []), ...courses]}
                        aria-describedby={errors.courseInterest ? errId('course') : undefined} {...register('courseInterest')}
                    />
                </Field>
                <Field label="State (optional)" htmlFor={fieldId('state')} error={errors.stateId?.message}>
                    <Select
                        id={fieldId('state')}
                        placeholder={states.length ? "Select your state" : "No states listed"}
                        options={states.map((s) => ({ label: s.label, value: s.value }))}
                        aria-describedby={errors.stateId ? errId('state') : undefined} {...register('stateId')}
                    />
                </Field>
            </div>

            <Field label="Anything specific you want to discuss? (optional)" htmlFor={fieldId('message')} error={errors.message?.message} className="mt-3">
                <Textarea id={fieldId('message')} rows={3} maxLength={1000} invalid={Boolean(errors.message)} aria-describedby={errors.message ? errId('message') : undefined} {...register('message')} />
            </Field>

            <div aria-hidden className="pointer-events-none absolute left-[-9999px]">
                <input tabIndex={-1} autoComplete="off" {...register('website')} />
            </div>

            <label className="mt-3 flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-line p-3 text-xs leading-relaxed text-ink-soft">
                <Checkbox required className="h-5 w-5" aria-describedby={errors.consent ? errId('consent') : undefined} invalid={Boolean(errors.consent)} {...register('consent')} />
                {consentText.trim() || 'I agree to be contacted about my counselling request.'}
            </label>
            <p className="mt-2 text-xs text-ink-soft">Review our <Link href="/privacy-policy" className="font-bold text-navy-700 underline">Privacy Policy</Link> before submitting your contact details.</p>
            {errors.consent ? (
                <p id={errId('consent')} role="alert" className="mt-1 text-[11.5px] font-semibold text-red-alert">
                    {errors.consent.message}
                </p>
            ) : null}

            {serverError ? (
                <p ref={errorRef} tabIndex={-1} role="alert" className="mt-3 rounded-lg bg-orange-50 p-3 text-[12.5px] font-semibold text-red-alert">
                    {serverError}
                </p>
            ) : null}

            <Button type="submit" variant="primary" size="lg" full className="mt-4" disabled={isSubmitting || grouped.length === 0 || modeOptions.length === 0} loading={isSubmitting} loadingText="Submitting…">
                Request free session
                <CalendarCheck className="h-4 w-4" aria-hidden />
            </Button>
        </form>
    );
}
