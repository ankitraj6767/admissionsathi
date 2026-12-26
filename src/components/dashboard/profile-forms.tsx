'use client';

import { useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Download, Save, ShieldAlert } from 'lucide-react';
import { notificationPreferencesSchema, updateProfileSchema } from '@/schemas/auth.schema';
import {
    deleteMyAccountAction,
    exportMyDataAction,
    updateNotificationPreferencesAction,
    updateProfileAction,
} from '@/actions/account.actions';
import { Button } from '@/components/ui/button';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { Checkbox, Field, Input, Select } from '@/components/ui/field';
import { SectionCard } from '@/components/shared/section-views';
import { DashboardIntro } from '@/components/dashboard/dashboard-ui';
import { GENDERS, RESERVATION_CATEGORIES } from '@/config/constants';
import type { SelectOption } from '@/types/common';
import type { z } from 'zod';

type ProfileValues = z.input<typeof updateProfileSchema>;
type PrefValues = z.input<typeof notificationPreferencesSchema>;
type Message = { ok: boolean; text: string };
type Contact = { email: string; emailVerified: boolean; phoneVerified: boolean };

function Feedback({ message }: { message: Message | null }) {
    if (!message) return null;
    return <p role={message.ok ? 'status' : 'alert'} className={`break-words rounded-xl border px-3 py-2 text-sm font-semibold ${message.ok ? 'border-navy-100 bg-navy-50 text-navy-900' : 'border-red-200 bg-red-50 text-red-alert'}`}>{message.text}</p>;
}

const channelOptions = [
    { value: 'email', label: 'Email' },
    { value: 'whatsapp', label: 'WhatsApp' },
    { value: 'sms', label: 'SMS' },
    { value: 'in_app', label: 'In-app notifications' },
] as const;
const topicOptions = [
    { name: 'examAlerts', label: 'Exam dates and registration' },
    { name: 'admissionAlerts', label: 'Admission deadlines' },
    { name: 'savedCollegeUpdates', label: 'Updates on saved colleges' },
    { name: 'marketing', label: 'Offers and product updates (marketing)' },
] as const;

function includeCurrent(options: SelectOption[], value: unknown) {
    if (typeof value !== 'string' || !value || options.some((option) => option.value === value)) return options;
    return [...options, { value, label: 'Previously saved value (not in current options)' }];
}

export function ProfileForms({
    states,
    defaults,
    preferences,
    contact,
    canCloseAccount,
    profileRevision,
    preferencesRevision,
}: {
    states: SelectOption[];
    defaults: ProfileValues;
    preferences: PrefValues;
    contact: Contact;
    canCloseAccount: boolean;
    profileRevision?: string;
    preferencesRevision?: string;
}) {
    const [profileMessage, setProfileMessage] = useState<Message | null>(null);
    const [prefMessage, setPrefMessage] = useState<Message | null>(null);
    const [dangerMessage, setDangerMessage] = useState<Message | null>(null);
    const [pending, setPending] = useState<'export' | 'close' | null>(null);
    const [confirmClose, setConfirmClose] = useState(false);
    const [closed, setClosed] = useState<{ savedCleanupPending: boolean } | null>(null);
    const closeButton = useRef<HTMLButtonElement>(null);
    const cancelButton = useRef<HTMLButtonElement>(null);
    const [saved, setSaved] = useState(defaults);
    const [revision, setRevision] = useState(profileRevision);
    const [prefRevision, setPrefRevision] = useState(preferencesRevision);
    const [savedPhoneVerified, setSavedPhoneVerified] = useState(contact.phoneVerified);

    const profileForm = useForm<ProfileValues>({
        resolver: zodResolver(updateProfileSchema),
        defaultValues: defaults,
    });
    const prefForm = useForm<PrefValues>({
        resolver: zodResolver(notificationPreferencesSchema),
        defaultValues: preferences,
    });
    const phone = useWatch({ control: profileForm.control, name: 'phone' }) ?? '';
    const stateId = useWatch({ control: profileForm.control, name: 'stateId' }) ?? '';
    const cityId = useWatch({ control: profileForm.control, name: 'cityId' }) ?? '';
    const stateChanged = stateId !== (saved.stateId ?? '');
    const channels = useWatch({ control: prefForm.control, name: 'channels' }) ?? [];
    const phoneChanged = phone.trim() !== (saved.phone ?? '');
    const phoneLabel = phoneChanged ? 'Unsaved change — contact is not verified by saving.' : !saved.phone ? 'No mobile number saved.' : savedPhoneVerified ? 'Verified saved mobile number.' : 'Saved mobile number is not verified.';
    const fieldError = (name: keyof ProfileValues) => profileForm.formState.errors[name]?.message;
    const fieldAttrs = (name: keyof ProfileValues, id: string, hint = false) => ({
        invalid: Boolean(fieldError(name)),
        'aria-describedby': fieldError(name) ? `${id}-error` : hint ? `${id}-hint` : undefined,
    });

    async function onExport() {
        if (pending) return;
        setPending('export');
        setDangerMessage(null);
        try {
            const result = await exportMyDataAction();
            if (!result.ok) { setDangerMessage({ ok: false, text: result.error }); return; }
            const blob = new Blob([result.data.json], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'admission-sathi-my-data.json';
            document.body.append(link);
            try { link.click(); } finally {
                link.remove();
                // Let the browser start reading the file before revoking its URL.
                window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
            }
            setDangerMessage({ ok: true, text: result.data.partial
                ? 'Your bounded export is ready. Some records or result rows were limited; check the coverage section in your download. Keep the file private.'
                : 'Your bounded export is ready. Check your browser downloads and keep the file private.' });
        } catch {
            setDangerMessage({ ok: false, text: 'Could not prepare the export. Please try again.' });
        } finally { setPending(null); }
    }

    async function onDelete() {
        if (!canCloseAccount || !confirmClose || pending) return;
        setPending('close');
        setDangerMessage(null);
        try {
            const result = await deleteMyAccountAction();
            if (!result.ok) { setDangerMessage({ ok: false, text: result.error }); return; }
            setClosed({ savedCleanupPending: result.data.savedCleanupPending });
            setDangerMessage({ ok: true, text: result.message ?? 'Your account has been closed.' });
        } catch {
            setDangerMessage({ ok: false, text: 'The closure request could not be completed. Check your account before retrying.' });
        } finally { setPending(null); }
    }

    if (closed) return (
        <div className="min-w-0 space-y-4">
            <DashboardIntro title="Your account is closed" description="Sign-in access has ended." />
            <div role="status" className="rounded-xl border border-line bg-white p-4">
                <p className="text-sm font-bold text-navy-900">{closed.savedCleanupPending
                    ? 'Saved-item cleanup is pending. It will be retried when the account cleanup worker runs; completion is not yet confirmed.'
                    : 'Your saved-item cleanup is confirmed.'}</p>
                <p className="mt-2 text-sm text-ink-soft">Previously linked service records may remain. This does not cancel bookings, unsubscribe a separate newsletter or remove browser-local plans. Contact support about further retention requests.</p>
                <Button type="button" variant="navy" className="mt-3" onClick={() => window.location.assign('/')}>Return to home page</Button>
            </div>
        </div>
    );

    return (
        <div className="min-w-0 space-y-4">
            <DashboardIntro title="Your account settings" description="Manage your contact details, optional updates and account data." actions={[
                { label: 'Notification preferences', href: '#notification-preferences' },
                { label: 'Privacy & data', href: '#privacy-data' },
                { label: 'Notification inbox', href: '/dashboard/notifications' },
            ]} />
            <SectionCard title="Personal details" icon="UserCheck">
                <div className="mb-4 rounded-xl border border-line bg-muted/40 p-3">
                    <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">Sign-in email</p>
                    <p className="mt-1 break-all text-sm font-bold text-navy-900">{contact.email}</p>
                    <p className="mt-1 text-xs text-ink-soft">{contact.emailVerified ? 'Email verified.' : 'Email verification is not recorded.'} Email cannot be changed on this form.</p>
                </div>
                <form
                    onChange={() => setProfileMessage(null)}
                    onSubmit={profileForm.handleSubmit(async (values) => {
                        setProfileMessage(null);
                        try {
                            // Clear location only when the student chooses to.
                            // State changes remove the old city rather than
                            // silently retaining a mismatched geography.
                            const submitted = { ...values,
                                passingYear: values.passingYear === null && saved.passingYear === undefined ? undefined : values.passingYear,
                                ...(stateChanged ? { cityId: '' } : {}),
                                ...(revision ? { profileRevision: revision } : {}),
                            };
                            const result = await updateProfileAction(submitted);
                            if (!result.ok) {
                                const fields = ['name', 'phone', 'stateId', 'cityId', 'currentQualification', 'passingYear', 'category', 'gender'] as const;
                                for (const field of fields) {
                                    const message = result.fieldErrors?.[field]?.[0];
                                    if (message) profileForm.setError(field, { type: 'server', message });
                                }
                                setProfileMessage({ ok: false, text: result.error });
                                return;
                            }
                            if ((values.phone ?? '') !== (saved.phone ?? '')) setSavedPhoneVerified(false);
                            if (result.data.revision) setRevision(result.data.revision);
                            const updated = { ...values, cityId: stateChanged ? '' : values.cityId, passingYear: values.passingYear ?? undefined };
                            setSaved(updated);
                            profileForm.reset(updated);
                            setProfileMessage({ ok: true, text: result.message ?? 'Profile updated.' });
                        } catch { setProfileMessage({ ok: false, text: 'Could not save your profile. Your edits are still here.' }); }
                    })}
                    className="space-y-4" noValidate
                >
                    <fieldset disabled={profileForm.formState.isSubmitting} className="min-w-0 space-y-4">
                        <legend className="sr-only">Personal details</legend>
                        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                            <Field label="Full name" htmlFor="pf-name" required error={fieldError('name')}>
                                <Input id="pf-name" required autoComplete="name" maxLength={120} {...fieldAttrs('name', 'pf-name')} {...profileForm.register('name')} />
                            </Field>
                            <Field label="Mobile number (optional)" htmlFor="pf-phone" error={fieldError('phone')} hint="Enter an Indian mobile number, or leave blank to remove it.">
                                <Input id="pf-phone" type="tel" autoComplete="tel" inputMode="tel" {...fieldAttrs('phone', 'pf-phone', true)} {...profileForm.register('phone')} />
                                <p className="text-xs font-semibold text-navy-700" role="status">{phoneLabel}</p>
                            </Field>
                            <Field label="State (optional)" htmlFor="pf-state" error={fieldError('stateId')} hint="Choose Prefer not to say to remove your saved state. Changing state also removes any previously saved city.">
                                <Select id="pf-state" placeholder="Prefer not to say" options={includeCurrent(states, saved.stateId)} {...fieldAttrs('stateId', 'pf-state', true)} {...profileForm.register('stateId')} />
                            </Field>
                            {saved.cityId ? <div className="rounded-xl border border-line p-3">
                                <p className="text-sm font-bold text-ink">Saved city (optional)</p>
                                <p className="mt-1 text-xs text-ink-soft">{stateChanged ? 'Your saved city will be removed when you save the new state.' : cityId ? 'A city is stored in your account.' : 'Your saved city will be removed when you save.'}</p>
                                {!stateChanged && <button type="button" className="mt-2 min-h-11 rounded-lg border border-line px-3 text-sm font-bold text-navy-700" onClick={() => profileForm.setValue('cityId', cityId ? '' : saved.cityId ?? '', { shouldDirty: true })}>{cityId ? 'Remove saved city' : 'Keep saved city'}</button>}
                                {fieldError('cityId') && <p role="alert" className="text-xs font-semibold text-red-alert">{fieldError('cityId')}</p>}
                            </div> : null}
                            <Field label="Current qualification (optional)" htmlFor="pf-qual" error={fieldError('currentQualification')}>
                                <Input id="pf-qual" maxLength={120} placeholder="e.g. Class 12 (PCM)" {...fieldAttrs('currentQualification', 'pf-qual')} {...profileForm.register('currentQualification')} />
                            </Field>
                            <Field label="Passing year (optional)" htmlFor="pf-year" error={fieldError('passingYear')} hint="Enter a year between 1980 and 2100, or leave blank to remove your saved year.">
                                <Input id="pf-year" type="number" inputMode="numeric" min={1980} max={2100} step={1} {...fieldAttrs('passingYear', 'pf-year', true)}
                                    {...profileForm.register('passingYear', { setValueAs: (value) => value === '' ? null : value === undefined ? undefined : Number(value) })} />
                            </Field>
                            <Field label="Category (optional)" htmlFor="pf-category" error={fieldError('category')}>
                                <Select id="pf-category" placeholder="Prefer not to say" options={includeCurrent(RESERVATION_CATEGORIES.map((value) => ({ label: value, value })), saved.category)} {...fieldAttrs('category', 'pf-category')} {...profileForm.register('category')} />
                            </Field>
                            <Field label="Gender (optional)" htmlFor="pf-gender" error={fieldError('gender')}>
                                <Select id="pf-gender" placeholder="Prefer not to say" options={includeCurrent(GENDERS.map((value) => ({ label: value, value })), saved.gender)} {...fieldAttrs('gender', 'pf-gender')} {...profileForm.register('gender')} />
                            </Field>
                        </div>
                        <Feedback message={profileMessage} />
                        <Button type="submit" variant="navy" loading={profileForm.formState.isSubmitting} className="w-full sm:w-auto">
                            <Save className="h-4 w-4" aria-hidden /> Save profile
                        </Button>
                    </fieldset>
                </form>
            </SectionCard>

            <SectionCard id="notification-preferences" title="Notification preferences" icon="BellRing">
                <p className="mb-3 text-sm leading-relaxed text-ink-soft">Optional updates use your selected topics and channels. Email, SMS and WhatsApp also require a verified contact and an available delivery provider. Account security and replies to services you request are separate; changing these preferences does not cancel a booking or enquiry. Changes affect future optional deliveries; a message already dispatched may still arrive.</p>
                <form onChange={() => setPrefMessage(null)} noValidate
                    onSubmit={prefForm.handleSubmit(async (values) => {
                        setPrefMessage(null);
                        try {
                            const result = await updateNotificationPreferencesAction({
                                ...values, ...(prefRevision ? { preferencesRevision: prefRevision } : {}),
                            });
                            if (result.ok) {
                                if (result.data.preferencesRevision) setPrefRevision(result.data.preferencesRevision);
                                prefForm.reset(values);
                            }
                            setPrefMessage({ ok: result.ok, text: result.ok ? (result.message ?? 'Preferences saved.') : result.error });
                        } catch { setPrefMessage({ ok: false, text: 'Could not save preferences. Your selections are still here.' }); }
                    })}
                    className="space-y-4">
                    <fieldset disabled={prefForm.formState.isSubmitting} className="min-w-0 space-y-4">
                        <legend className="sr-only">Optional updates</legend>
                        <fieldset className="min-w-0">
                            <legend className="mb-2 text-sm font-bold text-ink">Delivery channels</legend>
                            <div className="grid gap-2 sm:grid-cols-2">
                                {channelOptions.map(({ value, label }) => (
                                    <label key={value} className="flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border border-line bg-white p-3 text-sm font-semibold text-ink">
                                        <Checkbox value={value} {...prefForm.register('channels')} />
                                        <span className="min-w-0">{label}<span className="mt-0.5 block text-xs font-normal text-ink-soft">{value === 'in_app' ? 'Account inbox' : value === 'email' ? (contact.emailVerified ? 'Verified email on file' : 'Email verification required') : (savedPhoneVerified ? 'Verified mobile on file' : 'Verified mobile required')}</span></span>
                                    </label>
                                ))}
                            </div>
                            {!channels.length && <p className="mt-2 text-xs text-ink-soft">No optional channels selected. Requested-service and security notices are separate.</p>}
                        </fieldset>
                        <fieldset className="min-w-0">
                            <legend className="mb-2 text-sm font-bold text-ink">Topics</legend>
                            <div className="grid gap-2 sm:grid-cols-2">
                                {topicOptions.map(({ name, label }) => <label key={name} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line bg-white p-3 text-sm text-ink">
                                    <Checkbox {...prefForm.register(name)} /> {label}
                                </label>)}
                            </div>
                        </fieldset>
                        <Feedback message={prefMessage} />
                        <Button type="submit" variant="navy" loading={prefForm.formState.isSubmitting} className="w-full sm:w-auto">Save preferences</Button>
                    </fieldset>
                </form>
            </SectionCard>

            <SectionCard id="privacy-data" title="Privacy & data" icon="Shield">
                <div className="space-y-4">
                    <div className="rounded-xl border border-line p-3">
                        <h3 className="text-sm font-bold text-navy-900">Download account data</h3>
                        <p className="mt-1 text-sm leading-relaxed text-ink-soft">Download a private JSON snapshot of your recorded account and preferences, saved items and notes, linked enquiries, bookings, prediction history, loan scenarios, reviews, saved comparisons and in-app alert metadata. It contains personal information; keep it private. Nothing is sent to another service or deleted.</p>
                        <details className="mt-2 rounded-lg border border-line p-2.5 text-xs leading-relaxed text-ink-soft">
                            <summary className="cursor-pointer font-semibold text-navy-800">What the bounded export includes and omits</summary>
                            <p className="mt-2">Latest records only: up to 500 saved items, 150 each of enquiries, bookings, loan scenarios and inbox metadata, 40 predictor runs (up to 25 stored result rows each), 60 reviews and 100 linked comparisons. File-size limits also apply. The JSON reports limited sections.</p>
                            <p className="mt-2">Guest and browser-only records, historical assistant transcripts, mailbox-based newsletter records, internal staff notes, private meeting links, message payloads, credentials and operational logs are omitted. Contact support if you need further records reviewed.</p>
                        </details>
                        <Button variant="outline" type="button" onClick={onExport} loading={pending === 'export'} disabled={Boolean(pending)} className="mt-3 w-full sm:w-auto">
                            <Download className="h-4 w-4" aria-hidden /> Export my data
                        </Button>
                    </div>
                    <div className="rounded-xl border border-red-200 p-3">
                        <h3 className="text-sm font-bold text-navy-900">Close your account</h3>
                        <p className="mt-1 text-sm leading-relaxed text-ink-soft">Closing anonymises your profile, requests removal of saved items and ends access to this account. Saved-item cleanup may finish later. Linked enquiries, bookings, predictions, reviews, loan scenarios, comparisons, alert history and operational records can remain. This does not itself cancel a booking or unsubscribe a separate newsletter. Browser-local planner and decision entries are separate and are not removed or exported by these controls. Contact support for further data or retention requests.</p>
                        <p className="mt-2 text-sm leading-relaxed text-ink-soft">Account closure does not itself revoke previously issued comparison links. <Link href="/dashboard/comparison-shares" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Review and revoke active expiring links before closing</Link>. Direct public college URLs remain public.</p>
                        {!canCloseAccount ? <p className="mt-2 text-sm font-semibold text-navy-800">Staff accounts must be closed by another authorised administrator.</p> : confirmClose ? (
                            <div className="mt-3 space-y-2">
                                <p className="text-sm font-bold text-red-alert">Confirm account closure? You will lose access to this account.</p>
                                <div className="flex flex-wrap gap-2">
                                    <Button ref={cancelButton} type="button" variant="outline" disabled={Boolean(pending)} onClick={() => {
                                        setConfirmClose(false);
                                        requestAnimationFrame(() => closeButton.current?.focus());
                                    }}>Keep account</Button>
                                    <Button type="button" variant="danger" disabled={Boolean(pending)} loading={pending === 'close'} onClick={onDelete}>Confirm closure</Button>
                                </div>
                            </div>
                        ) : <Button ref={closeButton} type="button" variant="danger" disabled={Boolean(pending)} className="mt-3 w-full sm:w-auto" onClick={() => {
                            setConfirmClose(true);
                            setDangerMessage(null);
                            requestAnimationFrame(() => cancelButton.current?.focus());
                        }}>
                            <ShieldAlert className="h-4 w-4" aria-hidden /> Close my account
                        </Button>}
                    </div>
                    <Feedback message={dangerMessage} />
                </div>
            </SectionCard>
        </div>
    );
}
