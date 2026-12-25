'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { CalendarCheck, CheckCircle2 } from 'lucide-react';
import { leadFormSchema, PREFERRED_TIME_OPTIONS, type LeadFormValues } from '@/schemas/lead.schema';
import { submitLeadAction } from '@/actions/lead.actions';
import { Button } from '@/components/ui/button';
import { Checkbox, Input, Select } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { captureUtm, track } from '@/lib/analytics/client';
import { ANALYTICS_EVENTS } from '@/lib/analytics/events';
import { cn } from '@/lib/utils';
import { PrivateReceiptReference } from '@/components/forms/private-receipt-reference';
import type { SelectOption } from '@/types/common';

export interface CounsellingFormProps {
    title: string;
    subtitle?: string;
    submitLabel?: string;
    badges?: { label: string; icon?: string }[];
    courses: SelectOption[];
    states?: SelectOption[];
    showEmail?: boolean;
    showState?: boolean;
    consentText: string;
    source?: LeadFormValues['source'];
    sourceDetail?: string;
    collegeSlug?: string;
    examSlug?: string;
    variant?: 'dark' | 'light';
    className?: string;
}

function newIdempotencyKey() {
    return `lead_${crypto.randomUUID()}`;
}

/**
 * Free counselling lead form.
 * Same component powers the hero panel (dark), the /book-counselling page and
 * entity enquiry sheets (light) — only the palette and hidden tracking change.
 */
export function CounsellingForm({
    title,
    subtitle,
    submitLabel = 'Request counselling',
    badges = [],
    courses,
    states = [],
    showEmail = false,
    showState = true,
    consentText,
    source = 'homepage_counselling_form',
    sourceDetail,
    collegeSlug,
    examSlug,
    variant = 'dark',
    className,
}: CounsellingFormProps) {
    const dark = variant === 'dark';
    const id = useId();
    const mountedAt = useRef(0);
    const successRef = useRef<HTMLDivElement>(null);
    const errorRef = useRef<HTMLParagraphElement>(null);
    const formRef = useRef<HTMLFormElement>(null);
    const startedTracked = useRef(false);
    const [success, setSuccess] = useState<{ reference: string; counsellorName?: string } | null>(null);
    const [serverError, setServerError] = useState<string | null>(null);
    const idempotencyKey = useRef<string | null>(null);
    const fieldId = (name: string) => `${id}-${name}`;
    const errorId = (name: string) => `${fieldId(name)}-error`;
    const labelClass = cn('mb-1 block text-xs font-semibold', dark ? 'text-white/90' : 'text-ink');
    const errorMessage = (name: string, message?: string) => message ? (
        <p id={errorId(name)} role="alert" className={cn('mt-1 text-xs font-semibold', dark ? 'text-orange-200' : 'text-red-alert')}>{message}</p>
    ) : null;

    const {
        register,
        handleSubmit,
        setError,
        reset,
        formState: { errors, isSubmitting },
    } = useForm<LeadFormValues>({
        resolver: zodResolver(leadFormSchema),
        defaultValues: {
            name: '',
            phone: '',
            email: '',
            courseInterest: '',
            preferredTime: '',
            stateId: '',
            consent: false,
            source,
            sourceDetail,
            collegeSlug,
            examSlug,
            idempotencyKey: 'client-pending',
            website: '',
        },
    });

    useEffect(() => {
        mountedAt.current = Date.now();
    }, []);

    useEffect(() => { if (success) successRef.current?.focus(); }, [success]);
    useEffect(() => { if (serverError) errorRef.current?.focus(); }, [serverError]);

    const onFirstInteraction = () => {
        if (startedTracked.current) return;
        startedTracked.current = true;
        track({ name: ANALYTICS_EVENTS.counsellingFormStart, properties: { source } });
    };

    const onSubmit = async (values: LeadFormValues) => {
        setServerError(null);
        const utm = captureUtm();

        let result: Awaited<ReturnType<typeof submitLeadAction>>;
        try {
            idempotencyKey.current ??= newIdempotencyKey();
            result = await submitLeadAction({
            ...values,
            idempotencyKey: idempotencyKey.current,
            elapsedMs: Date.now() - mountedAt.current,
            utm: {
                source: utm.utm_source,
                medium: utm.utm_medium,
                campaign: utm.utm_campaign,
                term: utm.utm_term,
                content: utm.utm_content,
                gclid: utm.gclid,
                fbclid: utm.fbclid,
                referrer: utm.referrer,
                landingPage: utm.landing_page,
            },
            });
        } catch {
            setServerError('Unable to confirm receipt. Your details are still here; please try again.');
            return;
        }

        if (result.ok) {
            setSuccess({ reference: result.data.reference, counsellorName: result.data.counsellorName });
            track({
                name: ANALYTICS_EVENTS.counsellingFormSubmit,
                properties: { source },
            });
            reset();
            return;
        }

        if (result.fieldErrors) {
            Object.entries(result.fieldErrors).forEach(([field, messages]) => {
                setError(field as keyof LeadFormValues, { message: messages[0] });
            });
        }
        setServerError(result.error);
    };

    if (success) {
        return (
            <div ref={successRef} tabIndex={-1} role="status"
                className={cn(
                    'rounded-panel p-5 text-center',
                    dark ? 'bg-navy-800 text-white' : 'border border-line bg-white',
                    className,
                )}
            >
                <span
                    className={cn(
                        'mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full',
                        dark ? 'bg-green/20 text-green' : 'bg-green-50 text-green',
                    )}
                >
                    <CheckCircle2 className="h-6 w-6" aria-hidden />
                </span>
                <h3 className={cn('mt-3 text-[16px] font-bold', dark && 'text-white')}>Request received</h3>
                <p className={cn('mt-1 text-[13px]', dark ? 'text-white/75' : 'text-ink-soft')}>
                    {success.counsellorName ? `Assigned counsellor: ${success.counsellorName}. ` : ''}Your contact request has been recorded. Keep the reference for follow-up; a session has not been booked yet.
                </p>
                <PrivateReceiptReference reference={success.reference} dark={dark} />
                <p className={cn('mt-2 text-xs leading-relaxed', dark ? 'text-white/80' : 'text-ink-soft')}>
                    Keep your reference privately. If you need to follow up or cannot find your receipt, use the <Link href="/contact" className="font-semibold underline">official contact page</Link> and provide the contact details used. A reference alone does not verify identity.
                </p>
                <Button
                    variant={dark ? 'outlineWhite' : 'outline'}
                    size="md"
                    className="mt-4"
                    onClick={() => { idempotencyKey.current = null; mountedAt.current = Date.now(); startedTracked.current = false; setSuccess(null); requestAnimationFrame(() => formRef.current?.querySelector('input')?.focus()); }}
                >
                    Submit another request
                </Button>
            </div>
        );
    }

    return (
        <div
            className={cn(
                'rounded-panel',
                dark
                    ? 'bg-navy-800 p-4 text-white shadow-[0_20px_45px_-25px_rgba(4,28,70,0.85)] md:p-5'
                    : 'border border-line bg-white p-4 shadow-card md:p-5',
                className,
            )}
        >
            <div className="mb-3.5">
                <h2 className={cn('text-[16px] font-extrabold leading-tight', dark ? 'text-white' : 'text-ink')}>
                    {title}
                </h2>
                {subtitle ? (
                    <p className={cn('mt-1 text-[12px]', dark ? 'text-white/70' : 'text-ink-soft')}>{subtitle}</p>
                ) : null}
            </div>

            <p className={cn("mb-3 text-xs leading-relaxed", dark ? "text-white/80" : "text-ink-soft")}>Request a callback, not a confirmed session. Required fields are marked *.</p>
            <form ref={formRef} aria-busy={isSubmitting} onSubmit={(event) => { void handleSubmit(onSubmit)(event); }} onFocus={onFirstInteraction} className="space-y-2.5" noValidate>
                <div>
                    <label htmlFor={fieldId('name')} className={labelClass}>
                        Your name *
                    </label>
                    <Input
                        id={fieldId('name')}
                        tone={dark ? 'dark' : 'light'}
                        placeholder="Your Name"
                        autoComplete="name" required
                        invalid={Boolean(errors.name)}
                        aria-describedby={errors.name ? errorId('name') : undefined} {...register('name')}
                    />
                    {errorMessage('name', errors.name?.message)}
                </div>

                <div>
                    <label htmlFor={fieldId('phone')} className={labelClass}>
                        Mobile number *
                    </label>
                    <Input
                        id={fieldId('phone')}
                        type="tel"
                        inputMode="numeric"
                        tone={dark ? 'dark' : 'light'}
                        placeholder="Mobile Number"
                        autoComplete="tel" required
                        invalid={Boolean(errors.phone)}
                        aria-describedby={errors.phone ? errorId('phone') : undefined} {...register('phone')}
                    />
                    {errorMessage('phone', errors.phone?.message)}
                </div>

                {showEmail ? (
                    <div>
                        <label htmlFor={fieldId('email')} className={labelClass}>
                            Email address (optional)
                        </label>
                        <Input
                            id={fieldId('email')}
                            type="email"
                            tone={dark ? 'dark' : 'light'}
                            placeholder="Email Address"
                            autoComplete="email"
                            invalid={Boolean(errors.email)}
                            aria-describedby={errors.email ? errorId('email') : undefined} {...register('email')}
                        />
                        {errorMessage('email', errors.email?.message)}
                    </div>
                ) : null}

                <div>
                    <label htmlFor={fieldId('course')} className={labelClass}>
                        Course of interest (optional)
                    </label>
                    <Select
                        id={fieldId('course')}
                        tone={dark ? 'dark' : 'light'}
                        placeholder={courses.length ? "Select a course" : "No courses listed"}
                        options={courses.map((c) => ({ label: c.label, value: c.value }))}
                        invalid={Boolean(errors.courseInterest)}
                        aria-describedby={errors.courseInterest ? errorId('course') : undefined} {...register('courseInterest')}
                    />
                    {errorMessage('course', errors.courseInterest?.message)}
                </div>

                <div>
                    <label htmlFor={fieldId('time')} className={labelClass}>
                        Preferred callback time (IST, optional)
                    </label>
                    <Select
                        id={fieldId('time')}
                        tone={dark ? 'dark' : 'light'}
                        placeholder="Select Preferred Time"
                        options={PREFERRED_TIME_OPTIONS}
                        aria-describedby={errors.preferredTime ? errorId('time') : undefined} {...register('preferredTime')}
                    />
                    {errorMessage('time', errors.preferredTime?.message)}
                </div>

                {showState && states.length > 0 ? (
                    <div>
                        <label htmlFor={fieldId('state')} className={labelClass}>
                            State (optional)
                        </label>
                        <Select
                            id={fieldId('state')}
                            tone={dark ? 'dark' : 'light'}
                            placeholder="Select State"
                            options={states.map((s) => ({ label: s.label, value: s.value }))}
                            aria-describedby={errors.stateId ? errorId('state') : undefined} {...register('stateId')}
                        />
                        {errorMessage('state', errors.stateId?.message)}
                    </div>
                ) : null}

                {/* Honeypot: visually hidden, not display:none, so bots still fill it */}
                <div aria-hidden className="pointer-events-none absolute left-[-9999px] h-0 w-0 overflow-hidden">
                    <label htmlFor={fieldId('website')}>Website</label>
                    <input id={fieldId('website')} tabIndex={-1} autoComplete="off" {...register('website')} />
                </div>

                <div className={cn("flex min-h-11 items-start gap-3 rounded-xl border p-3", dark ? "border-white/20" : "border-line")}>
                    <Checkbox required className="h-5 w-5" id={fieldId('consent')} invalid={Boolean(errors.consent)} aria-describedby={errors.consent ? errorId('consent') : undefined} {...register('consent')} />
                    <label
                        htmlFor={fieldId('consent')}
                        className={cn('cursor-pointer text-xs leading-relaxed', dark ? 'text-white/65' : 'text-ink-soft')}
                    >
                        {consentText.trim() || 'I agree to be contacted about my counselling request.'}
                    </label>
                </div>
                {errorMessage('consent', errors.consent?.message)}
                <p className={cn('text-xs leading-relaxed', dark ? 'text-white/80' : 'text-ink-soft')}>Review the <Link href="/privacy-policy" className="font-semibold underline">Privacy Policy</Link> before sharing your details.</p>

                {serverError ? (
                    <p ref={errorRef} tabIndex={-1} role="alert" className={cn('rounded-lg border border-current p-3 text-[12px] font-semibold', dark ? 'text-orange-200' : 'text-red-alert')}>
                        {serverError}
                    </p>
                ) : null}

                <Button type="submit" variant="primary" size="lg" full className="whitespace-normal leading-tight" loading={isSubmitting} loadingText="Submitting…">
                    {submitLabel}
                    <CalendarCheck className="h-4 w-4" aria-hidden />
                </Button>
            </form>

            {badges.length > 0 ? (
                <div
                    className={cn(
                        'mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3',
                        dark ? 'border-white/10' : 'border-line',
                    )}
                >
                    {badges.map((badge) => (
                        <span
                            key={badge.label}
                            className={cn(
                                'flex items-center gap-1 text-[10.5px] font-semibold',
                                dark ? 'text-white/75' : 'text-ink-soft',
                            )}
                        >
                            <Icon name={badge.icon} className={cn('h-3 w-3', dark ? 'text-green' : 'text-green')} />
                            {badge.label}
                        </span>
                    ))}
                </div>
            ) : null}
        </div>
    );
}
