'use client';

import { useEffect, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Star } from 'lucide-react';
import { RATING_FIELDS, reviewFormSchema, type ReviewFormValues, type ReviewFormInput } from '@/schemas/review.schema';
import { submitReviewAction } from '@/actions/review.actions';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, Textarea } from '@/components/ui/field';
import { cn } from '@/lib/utils';

/** Public review form with per-criterion star ratings. */
export function ReviewForm({
    collegeId,
    collegeSlug,
    collegeName,
}: {
    collegeId: string;
    collegeSlug: string;
    collegeName: string;
}) {
    const [done, setDone] = useState<string | null>(null);
    const receipt = useRef<HTMLDivElement>(null);
    const form = useRef<HTMLFormElement>(null);
    const focusedSubmission = useRef(0);
    const errorPanel = useRef<HTMLParagraphElement>(null);
    const [serverError, setServerError] = useState<string | null>(null);

    const {
        register,
        handleSubmit,
        setValue,
        clearErrors,
        control,
        formState: { errors, isSubmitting, submitCount },
    } = useForm<ReviewFormValues, unknown, ReviewFormInput>({
        resolver: zodResolver(reviewFormSchema),
        shouldFocusError: false,
        defaultValues: {
            collegeId,
            collegeSlug,
            authorName: '',
            email: '',
            isAnonymous: true,
            title: '',
            reviewText: '',
            ratings: {
                overall: 0,
                placement: 0,
                faculty: 0,
                infrastructure: 0,
                campusLife: 0,
                valueForMoney: 0,
            },
            consent: false,
            website: '',
        },
    });

    const ratings = useWatch({ control, name: 'ratings' });
    const anonymous = useWatch({ control, name: 'isAnonymous' });

    useEffect(() => { if (done) receipt.current?.focus(); }, [done]);
    useEffect(() => { if (serverError) errorPanel.current?.focus(); }, [serverError]);
    useEffect(() => {
        if (submitCount === focusedSubmission.current) return;
        focusedSubmission.current = submitCount;
        if (Object.keys(errors).length) form.current?.querySelector<HTMLElement>('[data-rating-invalid], [aria-invalid="true"]')?.focus();
    }, [errors, submitCount]);
    const anonymousInput = register('isAnonymous');
    const onSubmit = async (values: ReviewFormInput) => {
        setServerError(null);
        try {
            const submission = values.isAnonymous ? { ...values, authorName: undefined, courseName: undefined, passingYear: undefined } : values;
            const result = await submitReviewAction(submission);
            if (result.ok) setDone(result.message ?? 'Review submitted for moderation.');
            else setServerError(result.error);
        } catch { setServerError('Could not confirm that the review was received. Please retry later.'); }
    };

    if (done) {
        return (
            <div ref={receipt} tabIndex={-1} role="status" className="rounded-panel border border-green/30 bg-green-50 p-4">
                <p className="flex items-center gap-2 text-[13px] font-bold text-green">
                    <CheckCircle2 className="h-4 w-4" aria-hidden />
                    {done}
                </p>
                <p className="mt-2 text-sm text-ink-soft">New reviews are not published automatically. Duplicate submissions do not create another review.</p>
            </div>
        );
    }

    return (
        <form ref={form} onSubmit={handleSubmit(onSubmit)} className="min-w-0 space-y-4" noValidate>
            <p className="rounded-xl bg-muted p-3 text-sm leading-relaxed text-ink-soft">Share first-hand experience. All six ratings are required. Public text is reviewed before publication; enrollment and claims are not independently verified.</p>
            <label className="flex min-h-11 items-start gap-2 rounded-xl border border-line p-3 text-sm text-ink">
                <Checkbox {...anonymousInput} onChange={(event) => {
                    void anonymousInput.onChange(event);
                    if (event.target.checked) {
                        setValue('authorName', '');
                        setValue('courseName', '');
                        setValue('passingYear', '');
                        clearErrors(['authorName', 'courseName', 'passingYear']);
                    }
                }} />
                Publish anonymously (hide public name, course and passing year)
            </label>
            <input type="hidden" {...register('collegeId')} />
            <input type="hidden" {...register('collegeSlug')} />

            <fieldset>
                <legend className="mb-2 text-[12px] font-bold uppercase tracking-wide text-ink-soft">
                    Rate {collegeName}
                </legend>
                <div className="grid gap-2">
                    {RATING_FIELDS.map((field) => {
                        const value = Number(ratings?.[field.key] ?? 0);
                        return (
                            <div
                                key={field.key}
                                className="min-w-0 rounded-xl border border-line p-2"
                            >
                                <span className="text-[12.5px] font-semibold text-ink">{field.label}</span>
                                <span role="group" aria-label={field.label} className="mt-1 grid grid-cols-5 gap-0.5">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <button
                                            key={star}
                                            type="button"
                                            aria-label={`${field.label}: ${star} star${star > 1 ? 's' : ''}`}
                                            aria-pressed={star === value}
                                            data-rating-invalid={errors.ratings?.[field.key] ? "" : undefined}
                                            aria-describedby={errors.ratings?.[field.key] ? `review-rating-${field.key}-error` : undefined}
                                            onClick={() => setValue(`ratings.${field.key}`, star, { shouldValidate: true })}
                                            className="flex min-h-11 min-w-0 items-center justify-center rounded-md focus-visible:ring-2 focus-visible:ring-orange"
                                        >
                                            <Star
                                                className={cn(
                                                    'h-4 w-4',
                                                    star <= value ? 'fill-amber-alert text-amber-alert' : 'text-line',
                                                )}
                                                aria-hidden
                                            />
                                        </button>
                                    ))}
                                </span>
                                {errors.ratings?.[field.key] ? <p id={`review-rating-${field.key}-error`} className="text-xs text-red-alert">Select a rating from 1 to 5.</p> : null}
                            </div>
                        );
                    })}
                </div>
                {errors.ratings ? (
                    <p role="alert" className="mt-1 text-[11.5px] font-semibold text-red-alert">
                        Please select a rating for every criterion.
                    </p>
                ) : null}
            </fieldset>

            <div className="grid gap-3">
                {!anonymous ? <Field label="Public display name (a nickname is fine)" htmlFor="review-name" required error={errors.authorName?.message}>
                    <Input id="review-name" aria-describedby={errors.authorName ? "review-name-error" : undefined} invalid={Boolean(errors.authorName)} {...register('authorName')} />
                </Field> : null}
                <Field label="Email (not published)" hint="If you are signed in, use the email on your account. This does not verify student status." htmlFor="review-email" required error={errors.email?.message}>
                    <Input autoComplete="email" id="review-email" aria-describedby={errors.email ? "review-email-error" : "review-email-hint"} type="email" invalid={Boolean(errors.email)} {...register('email')} />
                </Field>
                {!anonymous ? <>
                <Field label="Course studied (self-reported, public, optional)" htmlFor="review-course" error={errors.courseName?.message}>
                    <Input id="review-course" invalid={Boolean(errors.courseName)} aria-describedby={errors.courseName ? "review-course-error" : undefined} placeholder="e.g. B.Tech CSE" {...register('courseName')} />
                </Field>
                <Field label="Passing year (self-reported, public, optional)" htmlFor="review-year" error={errors.passingYear?.message}>
                    <Input id="review-year" invalid={Boolean(errors.passingYear)} aria-describedby={errors.passingYear ? "review-year-error" : undefined} type="number" inputMode="numeric" placeholder="e.g. 2024" {...register('passingYear')} />
                </Field></> : null}
            </div>

            <Field label="Headline" htmlFor="review-title" required error={errors.title?.message}>
                <Input
                    id="review-title" aria-describedby={errors.title ? "review-title-error" : undefined}
                    maxLength={200} placeholder="Sum up your experience in one line"
                    invalid={Boolean(errors.title)}
                    {...register('title')}
                />
            </Field>

            <Field label="Your review (at least 40 characters)" htmlFor="review-text" required error={errors.reviewText?.message}>
                <Textarea
                    id="review-text" aria-describedby={errors.reviewText ? "review-text-error" : undefined}
                    rows={5} maxLength={6000}
                    placeholder="Share specifics about teaching, placements, infrastructure and campus life."
                    invalid={Boolean(errors.reviewText)}
                    {...register('reviewText')}
                />
            </Field>

            <div className="grid gap-3">
                <Field label="Pros" htmlFor="review-pros" error={errors.pros?.message}>
                    <Textarea id="review-pros" invalid={Boolean(errors.pros)} aria-describedby={errors.pros ? "review-pros-error" : undefined} rows={3} {...register('pros')} />
                </Field>
                <Field label="Cons" htmlFor="review-cons" error={errors.cons?.message}>
                    <Textarea id="review-cons" invalid={Boolean(errors.cons)} aria-describedby={errors.cons ? "review-cons-error" : undefined} rows={3} {...register('cons')} />
                </Field>
            </div>

            <div aria-hidden className="pointer-events-none absolute left-[-9999px]">
                <input tabIndex={-1} autoComplete="off" {...register('website')} />
            </div>

            <label className="flex items-start gap-2 text-[12px] text-ink-soft">
                <Checkbox aria-describedby={errors.consent ? "review-consent-error" : undefined} invalid={Boolean(errors.consent)} {...register('consent')} />
                I confirm this review is based on my own experience, contains no abusive or defamatory content, and does not disclose personal contact details or identifying information about others.
            </label>
            {errors.consent ? (
                <p id="review-consent-error" role="alert" className="text-[11.5px] font-semibold text-red-alert">
                    {errors.consent.message}
                </p>
            ) : null}

            {serverError ? (
                <p ref={errorPanel} tabIndex={-1} role="alert" className="text-[12.5px] font-semibold text-red-alert">
                    {serverError}
                </p>
            ) : null}

            <Button type="submit" className="min-h-11 w-full" variant="primary" loading={isSubmitting} loadingText="Submitting…">
                Submit review
            </Button>
            <p className="text-[11px] text-ink-soft">
                Contact email is not displayed. Do not add phone numbers, email, IDs or private details in public text. Moderation does not independently verify student status and publication is not guaranteed.
            </p>
        </form>
    );
}
