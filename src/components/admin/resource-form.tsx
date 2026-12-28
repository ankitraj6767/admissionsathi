'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from 'react';
import dynamic from 'next/dynamic';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { useRouter } from 'next/navigation';
import { Controller, useForm } from 'react-hook-form';
import { CheckCircle2, ExternalLink, Save, Trash2 } from 'lucide-react';
import { createResourceAction, deleteResourceAction, updateResourceAction } from '@/actions/admin/crud.actions';
import { previewPublicationAction } from '@/actions/admin/publication-preflight.actions';
import { supportsPublicationReview, type PublicationReport } from '@/lib/admin/publication-preflight';
import { PublicationPreflightPanel } from '@/components/admin/publication-preflight-panel';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/field';
import { ImageField, type ImageValue } from '@/components/admin/image-field';
import { GalleryField, type GalleryItemValue } from '@/components/admin/gallery-field';
import { AdminReferencePicker } from './admin-reference-picker';
import { VideoUrlField } from '@/components/admin/video-url-field';
import { UrlField } from '@/components/admin/url-field';
import { cn, slugify } from '@/lib/utils';
import { formatAdminIstDateTime } from '@/lib/admin/booking-time';
import type { AdminField, AdminResource } from '@/config/admin-resources';

/**
 * The editor is the heaviest part of this form and most resources have no
 * richtext field at all, so it is fetched only when one is actually rendered
 * rather than shipped with every create/edit screen.
 */
const RichTextEditor = dynamic(
    () => import('@/components/admin/rich-text-editor').then((m) => m.RichTextEditor),
    {
        ssr: false,
        loading: () => <div className="skeleton h-64 w-full rounded-[10px]" aria-hidden />,
    },
);

export interface ResourceFormProps {
    resource: Pick<
        AdminResource,
        'key' | 'label' | 'labelSingular' | 'fields' | 'titleField' | 'slugField'
    >;
    mode: 'create' | 'edit';
    docId?: string;
    initialValues: Record<string, unknown>;
    referenceOptions: Record<string, { label: string; value: string }[]>;
    lockedReferenceFields?: string[];
    publicUrl?: string;
    canDelete: boolean;
}

function readPath(values: Record<string, unknown>, path: string): unknown {
    return path.split('.').reduce<unknown>((value, key) => {
        if (value && typeof value === 'object') return (value as Record<string, unknown>)[key];
        return undefined;
    }, values);
}

/**
 * Reads a field out of React Hook Form state, nested path first then literal key.
 *
 * RHF treats `.` in a field name as a path, so editing `contact.website` writes
 * `{ contact: { website } }` while the untouched default still sits under the
 * literal `'contact.website'` key. Resolving nested-first is what makes an edit
 * win over the stale default; the literal fallback mirrors RHF's own `get` and is
 * what returns the stored value for a field nobody touched.
 */
function readFormValue(values: Record<string, unknown>, path: string): unknown {
    if (!path.includes('.')) return values[path];

    const nested = readPath(values, path);
    return nested === undefined ? values[path] : nested;
}

/**
 * Collapses RHF state back into the flat, dotted payload the resource schema and
 * the Mongo `$set` are keyed by. Driven by the field list rather than by walking
 * the object, so a stray nested key can never reach the server.
 */
function toFlatPayload(
    fields: AdminField[],
    values: Record<string, unknown>,
    locked: readonly string[] = [],
    originalValues?: Record<string, unknown>,
): Record<string, unknown> {
    const payload: Record<string, unknown> = {};
    fields
        .filter((field) => !field.readOnly && !locked.includes(field.name))
        .forEach((field) => {
            const value = readFormValue(values, field.name);
            if ((field.type === 'reference' || (field.type === 'datetime' && ['publishedAt','publishDate','scheduledFor'].includes(field.name))) && originalValues && String(value ?? '') === String(originalValues[field.name] ?? '')) return;
            payload[field.name] = value;
        });
    return payload;
}

/** Field errors are stored nested for dotted names, so they read the same way. */
function readFieldError(
    errors: Record<string, unknown>,
    path: string,
): string | undefined {
    const entry = readFormValue(errors, path) as { message?: unknown } | undefined;
    return typeof entry?.message === 'string' ? entry.message : undefined;
}

function toInputValue(field: AdminField, value: unknown): unknown {
    if (value === undefined || value === null) {
        if (field.type === 'boolean') return false;
        if (field.type === 'multiselect' || field.type === 'tags') return [];
        if (field.type === 'gallery') return [];
        // `image` stays undefined rather than '' so a cleared field is
        // distinguishable from one that was never set.
        if (field.type === 'image') return undefined;
        return '';
    }
    // Object and array shapes are handed to their controlled editors untouched.
    if (field.type === 'image' || field.type === 'gallery') return value;
    if (field.type === 'boolean') return Boolean(value);
    if (field.type === 'multiselect') return (value as string[]).map(String);
    if (field.type === 'tags') return (value as string[]).map(String);
    if (field.type === 'json') return JSON.stringify(value, null, 2);
    if (field.type === 'date') return new Date(String(value)).toISOString().slice(0, 10);
    if (field.type === 'datetime') return field.timeZone === 'Asia/Kolkata' ? formatAdminIstDateTime(value) : new Date(String(value)).toISOString().slice(0, 16);
    if (field.type === 'reference') return String(value);
    return String(value);
}

/** Generic create/edit form generated from the resource field configuration. */
export function ResourceForm({
    resource,
    mode,
    docId,
    initialValues,
    referenceOptions,
    lockedReferenceFields = [],
    publicUrl,
    canDelete,
}: ResourceFormProps) {
    const router = useRouter();
    const [message, setMessage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const mutationState = useRef<'idle' | 'busy' | 'uncertain'>('idle');
    const [mutationKind, setMutationKind] = useState<'save' | 'delete' | null>(null);
    const [uncertain, setUncertain] = useState(false);
    const [preview, setPreview] = useState<PublicationReport | null>(null);
    const [previewError, setPreviewError] = useState<string | null>(null);
    const [previewPending, startPreview] = useTransition();
    const [previewStale, setPreviewStale] = useState(false);
    const previewRevision = useRef(0);
    const previewSubscription = useRef<{ unsubscribe: () => void } | null>(null);
    const previewEnabled = mode === 'edit' && Boolean(docId) && supportsPublicationReview(resource.key);

    const requiredRestricted = mode === 'create' && resource.fields.some(field => field.required && lockedReferenceFields.includes(field.name));
    const defaults = useMemo(() => {
        const out: Record<string, unknown> = {};
        resource.fields.forEach((field) => {
            out[field.name] = toInputValue(field, readPath(initialValues, field.name));
        });
        return out;
    }, [initialValues, resource.fields]);

    const {
        register,
        control,
        handleSubmit,
        setValue,
        getValues,
        subscribe,
        setError: setFieldError,
        formState: { errors, isSubmitting },
    } = useForm<Record<string, unknown>>({ defaultValues: defaults });

    // Booking values include reservation status and slot details. RHF retains
    // its mounted defaults after a router refresh, so compare the canonical
    // editable snapshot before allowing the full existing update payload.
    const bookingFields = useMemo(() => resource.key === 'counselling' && mode === 'edit'
        ? resource.fields.filter(field => !field.readOnly && !lockedReferenceFields.includes(field.name))
        : [], [resource.key, resource.fields, mode, lockedReferenceFields]);
    const bookingSnapshot = resource.key === 'counselling' && mode === 'edit'
        ? JSON.stringify([docId, bookingFields.map(field => [field.name, defaults[field.name]])])
        : null;
    const [reviewedBooking, setReviewedBooking] = useState({ id: docId, snapshot: bookingSnapshot });
    const bookingReviewRequired = bookingSnapshot !== null && reviewedBooking.snapshot !== bookingSnapshot;

    useLayoutEffect(() => {
        if (!bookingReviewRequired || reviewedBooking.id !== docId || !bookingFields.length) return;
        // A successful save may refresh to exactly what the editor already
        // displays. Only that exact agreement needs no additional review.
        let currentSnapshot = true;
        queueMicrotask(() => {
            if (!currentSnapshot) return;
            const current = getValues();
            const displayed = JSON.stringify([docId, bookingFields.map(field => [field.name, readFormValue(current, field.name)])]);
            if (displayed === bookingSnapshot) setReviewedBooking({ id: docId, snapshot: bookingSnapshot });
        });
        return () => { currentSnapshot = false; };
    }, [bookingReviewRequired, bookingSnapshot, bookingFields, reviewedBooking.id, docId, getValues]);

    const groups = useMemo(() => {
        const map = new Map<string, AdminField[]>();
        resource.fields.forEach((field) => {
            const group = field.group ?? 'Details';
            map.set(group, [...(map.get(group) ?? []), field]);
        });
        return Array.from(map.entries());
    }, [resource.fields]);

    const clearPreview = useCallback((stale: boolean) => {
        previewRevision.current += 1;
        previewSubscription.current?.unsubscribe();
        previewSubscription.current = null;
        setPreview(null);
        setPreviewError(null);
        setPreviewStale(stale);
    }, []);

    // No form-wide value subscription while there is no review to invalidate.
    // Dispose it after the first actual edit, including controlled editors,
    // and disregard any response from the previous snapshot.
    useEffect(() => () => {
        previewRevision.current += 1;
        previewSubscription.current?.unsubscribe();
        previewSubscription.current = null;
    }, []);
    const permissionContext = JSON.stringify([
        [...lockedReferenceFields].sort(),
        resource.fields.map(field => [field.name, field.type, Boolean(field.readOnly), Boolean(field.required)]),
    ]);
    useLayoutEffect(() => {
        if (previewSubscription.current) clearPreview(true);
    }, [clearPreview, docId, resource.key, previewEnabled, initialValues, permissionContext]);

    const runPreview = () => {
        if (!docId || !previewEnabled || previewPending || mutationState.current !== 'idle') return;
        clearPreview(false);
        const values = toFlatPayload(resource.fields, getValues(), lockedReferenceFields);
        const revision = previewRevision.current;
        previewSubscription.current = { unsubscribe: subscribe({ formState: { values: true }, callback: () => clearPreview(true) }) };
        startPreview(async () => {
            try {
                const result = await previewPublicationAction(resource.key, docId, values);
                if (previewRevision.current !== revision) return;
                if (result.ok) setPreview(result.data);
                else setPreviewError(result.error);
            } catch {
                if (previewRevision.current === revision) setPreviewError('Preview unavailable. Your unsaved edits have not been submitted.');
            }
        });
    };

    // Form submission and delete share one synchronous mutation lock. In
    // particular, a pending save must not race a delete (or a second create).
    const runMutation = async (kind: 'save' | 'delete', operation: () => Promise<void>) => {
        if (mutationState.current !== 'idle') return;
        mutationState.current = 'busy';
        setMutationKind(kind);
        try {
            await operation();
        } catch {
            // An interrupted response cannot establish whether the server
            // committed. Retain drafts and require explicit record review.
            mutationState.current = 'uncertain';
            setUncertain(true);
            setError(null);
            setMessage(null);
        } finally {
            if (mutationState.current === 'busy') mutationState.current = 'idle';
            setMutationKind(null);
        }
    };

    const onSubmit = async (values: Record<string, unknown>) => {
        if (mutationState.current !== 'idle' || bookingReviewRequired) return;
        setError(null);
        setMessage(null);
        clearPreview(false);

        if (requiredRestricted) { setError('A required relationship is restricted. Ask an appropriately authorized administrator to create this record.'); return; }
        const payload = toFlatPayload(resource.fields, values, lockedReferenceFields, mode === 'edit' ? defaults : undefined);

        await runMutation('save', async () => {
            const result =
                mode === 'create'
                    ? await createResourceAction(resource.key, payload)
                    : await updateResourceAction(resource.key, docId!, payload);

            if (result.ok) {
                setMessage(result.message ?? 'Saved.');
                if (mode === 'create') router.push(`/admin/${resource.key}/${result.data.id}`);
                else router.refresh();
                return;
            }

            if (result.fieldErrors) {
                Object.entries(result.fieldErrors).forEach(([field, messages]) =>
                    setFieldError(field, { message: messages[0] }),
                );
            }
            setError(result.error);
        });
    };

    const onDelete = () => {
        if (!docId || !canDelete || mode !== 'edit' || mutationState.current !== 'idle') return;
        if (!window.confirm(`Delete this ${resource.labelSingular.toLowerCase()}?`)) return;
        setError(null);
        setMessage(null);
        clearPreview(false);
        void runMutation('delete', async () => {
            const result = await deleteResourceAction(resource.key, docId);
            if (result.ok) router.push(`/admin/${resource.key}`);
            else setError(result.error);
        });
    };

    const renderField = (field: AdminField) => {
        const fieldError = readFieldError(errors as Record<string, unknown>, field.name);
        const id = `field-${field.name.replace(/\./g, '-')}`;
        const descriptionId = fieldError ? `${id}-error` : field.help ? `${id}-hint` : undefined;
        if (field.readOnly) {
            const value = readPath(initialValues, field.name);
            return <Field key={field.name} label={field.label} hint={field.help}><p className="rounded-lg border border-line bg-page px-3 py-2 text-sm text-ink">{lockedReferenceFields.includes(field.name) ? 'Restricted relationship' : typeof value === 'number' || (typeof value === 'string' && value) ? String(value) : 'Not recorded'}</p></Field>;
        }


        if (field.type === 'boolean') {
            return (
                <Field key={field.name} htmlFor={id} error={fieldError} hint={field.help}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-2 py-1.5 text-[12.5px] text-ink">
                        <Checkbox id={id} invalid={Boolean(fieldError)} aria-describedby={descriptionId} {...register(field.name)} />
                        <span>{field.label}</span>
                    </label>
                </Field>
            );
        }

        const inputControl = (() => {
            switch (field.type) {
                case 'textarea':
                    return <Textarea id={id} rows={3} aria-describedby={descriptionId} invalid={Boolean(fieldError)} {...register(field.name)} />;
                case 'richtext':
                    // Controlled, not `register`, because the editor is a
                    // contentEditable surface rather than a native input.
                    return (
                        <Controller
                            name={field.name}
                            control={control}
                            render={({ field: controlled }) => (
                                <RichTextEditor
                                    id={id}
                                    label={field.label}
                                    value={typeof controlled.value === 'string' ? controlled.value : ''}
                                    onChange={controlled.onChange}
                                    onBlur={controlled.onBlur}
                                    invalid={Boolean(fieldError)}
                                    placeholder={field.placeholder ?? 'Start typing, or paste from a document…'}
                                    aria-describedby={descriptionId}
                                />
                            )}
                        />
                    );
                case 'image':
                    return (
                        <Controller
                            name={field.name}
                            control={control}
                            render={({ field: controlled }) => (
                                <ImageField
                                    id={id}
                                    label={field.label}
                                    aspect={field.imageAspect}
                                    value={controlled.value as ImageValue | undefined}
                                    onChange={controlled.onChange}
                                    invalid={Boolean(fieldError)}
                                />
                            )}
                        />
                    );
                case 'gallery':
                    return (
                        <Controller
                            name={field.name}
                            control={control}
                            render={({ field: controlled }) => (
                                <GalleryField
                                    id={id}
                                    value={(controlled.value as GalleryItemValue[]) ?? []}
                                    onChange={controlled.onChange}
                                    invalid={Boolean(fieldError)}
                                />
                            )}
                        />
                    );
                case 'url':
                    return (
                        <Controller
                            name={field.name}
                            control={control}
                            render={({ field: controlled }) => (
                                <UrlField
                                    id={id}
                                    descriptionId={descriptionId}
                                    value={typeof controlled.value === 'string' ? controlled.value : ''}
                                    onChange={controlled.onChange}
                                    onBlur={controlled.onBlur}
                                    invalid={Boolean(fieldError)}
                                    placeholder={field.placeholder}
                                />
                            )}
                        />
                    );
                case 'video':
                    return (
                        <Controller
                            name={field.name}
                            control={control}
                            render={({ field: controlled }) => (
                                <VideoUrlField
                                    id={id}
                                    descriptionId={descriptionId}
                                    value={typeof controlled.value === 'string' ? controlled.value : ''}
                                    onChange={controlled.onChange}
                                    onBlur={controlled.onBlur}
                                    invalid={Boolean(fieldError)}
                                />
                            )}
                        />
                    );
                case 'json':
                    return (
                        <Textarea
                            id={id}
                            aria-describedby={descriptionId}
                            rows={6}
                            className="font-mono text-[12px]"
                            invalid={Boolean(fieldError)}
                            {...register(field.name)}
                        />
                    );
                case 'number':
                    return (
                        <Input
                            id={id}
                            aria-describedby={descriptionId}
                            type="number"
                            step={field.step ?? 1}
                            min={field.min}
                            max={field.max}
                            invalid={Boolean(fieldError)}
                            {...register(field.name)}
                        />
                    );
                case 'date':
                    return <Input id={id} aria-describedby={descriptionId} type="date" invalid={Boolean(fieldError)} {...register(field.name)} />;
                case 'datetime':
                    return <Input id={id} aria-describedby={descriptionId} type="datetime-local" step={field.timeZone === 'Asia/Kolkata' ? 0.001 : undefined} invalid={Boolean(fieldError)} {...register(field.name)} />;
                case 'select':
                    return (
                        <Select
                            id={id}
                            aria-describedby={descriptionId}
                            placeholder={field.required ? undefined : 'Not set'}
                            options={(field.options ?? []).map((option) => ({ label: String(option), value: String(option) }))}
                            invalid={Boolean(fieldError)}
                            {...register(field.name)}
                        />
                    );
                case 'multiselect':
                    return (
                        <select
                            id={id}
                            aria-describedby={descriptionId}
                            aria-invalid={Boolean(fieldError) || undefined}
                            multiple
                            size={Math.min(6, (field.options ?? []).length || 4)}
                            className="w-full rounded-[10px] border border-line bg-white px-3 py-2 text-[12.5px] outline-none focus:border-navy-300"
                            {...register(field.name)}
                        >
                            {(field.options ?? []).map((option) => (
                                <option key={String(option)} value={String(option)}>
                                    {String(option)}
                                </option>
                            ))}
                        </select>
                    );
                case 'reference': {
                    if (lockedReferenceFields.includes(field.name)) return <p id={id} className="rounded-lg border border-line bg-page px-3 py-2 text-xs font-semibold text-ink-soft">Restricted relationship. {mode === 'edit' ? 'Existing value will be preserved.' : 'Target read permission is not available.'}</p>;
                    return <Controller name={field.name} control={control} render={({ field: controlled }) =>
                        <AdminReferencePicker
                            id={id} name={controlled.name} label={field.label} descriptionId={descriptionId}
                            refModel={field.refModel ?? ''} labelField={field.refLabelField ?? 'name'}
                            initialOptions={referenceOptions[field.name] ?? []}
                            value={typeof controlled.value === 'string' ? controlled.value : ''}
                            onChange={controlled.onChange} onBlur={controlled.onBlur} selectRef={controlled.ref}
                            invalid={Boolean(fieldError)}
                        />
                    } />;
                }
                case 'tags':
                    return (
                        <Input
                            id={id}
                            aria-describedby={descriptionId}
                            placeholder="Comma separated values"
                            invalid={Boolean(fieldError)}
                            defaultValue={(defaults[field.name] as string[])?.join(', ') ?? ''}
                            onChange={(e) =>
                                setValue(
                                    field.name,
                                    e.target.value
                                        .split(',')
                                        .map((item) => item.trim())
                                        .filter(Boolean),
                                )
                            }
                        />
                    );
                case 'slug':
                    return (
                        <div className="flex gap-2">
                            <Input id={id} aria-describedby={descriptionId} invalid={Boolean(fieldError)} {...register(field.name)} />
                            <Button
                                type="button"
                                variant="outline"
                                size="md"
                                onClick={() => {
                                    const source = getValues(resource.titleField);
                                    if (typeof source === 'string') setValue(field.name, slugify(source));
                                }}
                            >
                                Generate
                            </Button>
                        </div>
                    );
                default:
                    return (
                        <Input
                            id={id}
                            aria-describedby={descriptionId}
                            placeholder={field.placeholder}
                            invalid={Boolean(fieldError)}
                            {...register(field.name)}
                        />
                    );
            }
        })();

        return (
            <Field
                key={field.name}
                label={field.label}
                htmlFor={id}
                required={field.required}
                error={fieldError}
                hint={field.help}
                className={cn(field.colSpan === 2 && 'sm:col-span-2')}
            >
                {inputControl}
            </Field>
        );
    };

    return (
        <form onSubmit={(event) => { void handleSubmit(onSubmit)(event); }} className="space-y-4" noValidate>
            {uncertain ? <div role="alert" className="space-y-2 rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-ink">
                <p>The last record change could not be confirmed. It may already have been saved or deleted. Review the current records before trying again. Your local draft remains here; leaving or reloading will discard unsaved edits.</p>
                <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => {
                        if (window.confirm('Review records? Any unsaved local edits will be discarded.')) window.location.assign(`/admin/${resource.key}`);
                    }}>Review current records</Button>
                    {mode === 'edit' ? <Button type="button" variant="outline" size="sm" onClick={() => {
                        if (window.confirm('Reload this record? Any unsaved local edits will be discarded.')) window.location.reload();
                    }}>Reload current record</Button> : null}
                </div>
            </div> : null}
            {bookingReviewRequired ? <div role="alert" className="space-y-2 rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-ink">
                <p>The current booking record has changed since this draft was opened. Saving the old status or appointment details could overwrite the refreshed record. Your local draft remains visible; review the current booking before saving again.</p>
                <Button type="button" variant="outline" size="sm" onClick={() => {
                    if (window.confirm('Reload the current booking? Any unsaved local draft will be discarded.')) window.location.reload();
                }}>Reload current booking</Button>
            </div> : null}
            {message ? (
                <p role="status" className="flex items-center gap-2 rounded-[10px] border border-green/30 bg-green-50 px-3 py-2 text-[12.5px] font-semibold text-green">
                    <CheckCircle2 className="h-4 w-4" aria-hidden />
                    {message}
                </p>
            ) : null}
            {error ? (
                <p role="alert" className="rounded-[10px] border border-red-100 bg-red-50 px-3 py-2 text-[12.5px] font-semibold text-red-alert">
                    {error}
                </p>
            ) : null}

            {requiredRestricted ? <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-ink">Creation requires access to the restricted required relationship. Ask an appropriately authorized administrator.</p> : null}

            {previewEnabled ? <div className="space-y-2">
                <Button type="button" variant="outline" loading={previewPending} disabled={isSubmitting || mutationKind !== null || uncertain || previewPending} onClick={runPreview}>Review unsaved form</Button>
                <p className="text-xs text-muted-foreground">Checks a snapshot of the current form without saving. Rerun after making any edits.</p>
                {previewStale ? <p role="status" className="text-sm font-semibold text-orange-700">The form or record changed since this review. Rerun Review unsaved form for the current draft.</p> : null}
                {previewError ? <p role="alert" className="text-sm text-red-alert">{previewError}</p> : null}
                {preview ? <PublicationPreflightPanel report={preview} editable /> : null}
            </div> : null}

            {groups.map(([group, fields]) => (
                <section key={group} className="rounded-panel border border-line bg-white p-4 shadow-card">
                    <h2 className="mb-3 text-[13px] font-extrabold uppercase tracking-wide text-navy-700">{group}</h2>
                    <div className="grid gap-3 sm:grid-cols-2">{fields.map(renderField)}</div>
                </section>
            ))}

            <div className="sticky bottom-0 flex flex-wrap items-center gap-2 rounded-panel border border-line bg-white/95 p-3 shadow-raised backdrop-blur">
                <Button type="submit" variant="primary" disabled={requiredRestricted || bookingReviewRequired || isSubmitting || mutationKind !== null || uncertain} loading={isSubmitting || mutationKind === 'save'} loadingText="Saving…">
                    <Save className="h-4 w-4" aria-hidden />
                    {mode === 'create' ? `Create ${resource.labelSingular.toLowerCase()}` : 'Save changes'}
                </Button>

                <Button asChild variant="outline">
                    <Link href={`/admin/${resource.key}`}>Back to list</Link>
                </Button>

                {publicUrl ? (
                    <Button asChild variant="ghost">
                        <Link href={publicUrl} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-4 w-4" aria-hidden />
                            {supportsPublicationReview(resource.key) ? 'View public route' : 'View live'}
                        </Link>
                    </Button>
                ) : null}

                {mode === 'edit' && canDelete ? (
                    <Button type="button" variant="danger" className="ml-auto" onClick={onDelete} disabled={isSubmitting || mutationKind !== null || uncertain}>
                        <Trash2 className="h-4 w-4" aria-hidden />
                        Delete
                    </Button>
                ) : null}
            </div>
        </form>
    );
}
