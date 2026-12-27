import 'server-only';
import mongoose, { Types, type ClientSession, type FilterQuery, type Model } from 'mongoose';
import { credentialVersion } from '@/lib/auth/credential-version';
import { z } from 'zod';
import '@/db/models';
import {
    aggregateAdminStatusCounts,
    bulkSetAdminDocValues,
    createAdminDoc,
    deleteAdminDoc,
    findAdminDocById,
    findAdminMutationDocs,
    findAdminFieldValue,
    listAdminReferenceOptions,
    paginateAdminDocs,
    setAdminDocValues,
} from '@/db/repositories/admin.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { getAssignableCounsellorById } from '@/db/repositories/counsellor.repository';
import { escapeRegex, slugify } from '@/lib/utils';
import { sanitizeRichText } from '@/lib/html/sanitize';
import { isSafeUrl } from '@/lib/html/policy';
import { parseVideoUrl, toEmbedUrl } from '@/lib/media/video';
import { safeInternalPath, safeWebUrl } from '@/lib/url';
import { activeRedirectRuleError } from '@/lib/redirect-pattern';
import { OFFICIAL_RESOURCE_LOCK_FIELDS, hasOfficialResourceMarker } from '@/lib/official-resource-integrity';
import { rejectOfficialResourceMarkerInput, validateOfficialResourceMutation } from '@/lib/admin/official-resource-mutation';
import { COLLEGE_CONTACT_FIELDS, validateCollegeContactMutation } from '@/lib/admin/college-contact-mutation';
import { ConflictError, NotFoundError, StaleDataError } from '@/lib/action-helpers';
import { authorizeAdminMutation, ensureAdminStaff, validateBulkAdminStatus } from '@/lib/auth/admin-mutation';
import { AuthorizationError, can, isStaff, resolvePermissions, type SessionActor } from '@/lib/auth/rbac';
import { readLiveRolePermissions } from '@/db/repositories/live-access.repository';
import { knownRoleKeys, resolveLiveAccess } from '@/lib/auth/live-permissions';
import { hasSourceClaimPolicy, isSourceClaimField, sourceClaimGuardFields, validateSourceClaimMutation } from '@/lib/admin/source-claims';
import { requiresRetainedOwner } from '@/lib/auth/owner-safety';
import { withRetainedRecoveryOwner } from '@/db/repositories/owner-safety.repository';
import { authorizeReferenceChanges, referenceReadPermission } from '@/lib/admin/reference-access';
import { adminDetailProjection, adminDetailViewSnapshot, adminListProjection, adminListViewRow } from '@/lib/admin/view-data';
import { adminStatusField, adminServerSort, normalizeAdminListQuery } from '@/lib/admin/list-controls';
import { parseAdminIstDateTime } from '@/lib/admin/booking-time';
import { editorialPublicationDateField, editorialPublicationDateFields, prepareEditorialPublicationDate } from '@/lib/admin/editorial-publication-date';
import { COLLEGE_HISTORICAL_LOCK_FIELDS, historicalEditableFields, historicalValue, protectHistoricalCollege, protectHistoricalRanking } from '@/lib/admin/historical-nirf-integrity';
import { EXAM_SCHEDULE_FIELDS, examScheduleGuardFields, prepareExamBaseScheduleMutation } from '@/lib/admin/exam-base-schedule-mutation';
import {examSourceIdentityGuardFields,prepareExamSourceIdentityMutation,rejectExamSourceIdentityMarkerInput} from '@/lib/admin/exam-source-identity-mutation';
import { BOOKING_STUDENT_FIELDS, BOOKING_SLOT_FIELDS, validateBookingHistoryMutation, bookingReservationForMutation, isReservingBookingStatus, prepareBookingPatch } from '@/lib/admin/booking-confirmation';
import { cancelLegacyAdminBookingNotices, newAdminBookingReference, withConfirmedBookingReservation } from '@/db/repositories/booking-reservation.repository';
import { enqueueReservedAppointmentNotices } from '@/db/repositories/appointment-notice.repository';
import { newReservationRevision, type AppointmentDispatchTicket } from '@/lib/counselling/appointment-notice';
import { logger } from '@/lib/logger';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';
import type { AdminField, AdminResource } from '@/config/admin-resources';
import type { Paginated } from '@/types/common';

/** Resolves the registered Mongoose model for a resource. */
export function modelFor(resource: AdminResource): Model<Record<string, unknown>> {
    const model = mongoose.models[resource.model];
    if (!model) throw new NotFoundError(`Model ${resource.model} is not registered.`);
    return model as unknown as Model<Record<string, unknown>>;
}

/* ----------------------------- validation -------------------------------- */

/**
 * A stored image reference. `url` is checked against the same scheme allow-list
 * as rich-text links, so a `javascript:` URL can never reach an `img src`.
 */
const imageRefSchema = z.object({
    url: z.string().min(1).max(1000).refine(isSafeUrl, 'Unsupported image URL'),
    alt: z.string().max(300).optional().or(z.literal('')),
    width: z.coerce.number().int().positive().optional(),
    height: z.coerce.number().int().positive().optional(),
    mediaId: z
        .string()
        .optional()
        .transform((v) => (v && Types.ObjectId.isValid(v) ? v : undefined)),
});

/**
 * One gallery tile. Videos are re-derived from their source URL on the server
 * rather than trusting the `embedUrl` the browser sent, so a crafted request
 * cannot put an arbitrary origin into an `iframe src`.
 */
const galleryItemInputSchema = z
    .object({
        kind: z.enum(['image', 'video']).default('image'),
        url: z.string().min(1).max(1000),
        alt: z.string().max(300).optional().or(z.literal('')),
        caption: z.string().max(300).optional().or(z.literal('')),
        width: z.coerce.number().int().positive().optional(),
        height: z.coerce.number().int().positive().optional(),
        mediaId: z
            .string()
            .optional()
            .transform((v) => (v && Types.ObjectId.isValid(v) ? v : undefined)),
        displayOrder: z.coerce.number().int().min(0).default(0),
    })
    .transform((item, ctx) => {
        if (item.kind === 'video') {
            const parsed = parseVideoUrl(item.url);
            if (!parsed) {
                ctx.addIssue({
                    code: 'custom',
                    message: `"${item.url}" is not a supported video URL`,
                });
                return z.NEVER;
            }
            return {
                ...item,
                videoProvider: parsed.provider,
                embedUrl: parsed.embedUrl,
                thumbnailUrl: parsed.thumbnailUrl,
            };
        }

        if (!isSafeUrl(item.url)) {
            ctx.addIssue({ code: 'custom', message: 'Unsupported image URL' });
            return z.NEVER;
        }

        return item;
    });

function fieldSchema(field: AdminField): z.ZodTypeAny {
    switch (field.type) {
        case 'number':
            return z.preprocess(
                (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
                z.number().min(field.min ?? -1e12).max(field.max ?? 1e12).optional(),
            );
        case 'boolean':
            return z.preprocess((v) => v === true || v === 'true' || v === 'on', z.boolean()).optional();
        case 'multiselect':
        case 'tags':
            return z.preprocess(
                (v) => (Array.isArray(v) ? v : typeof v === 'string' && v.length ? v.split(',').map((s) => s.trim()) : []),
                z.array(z.string().max(200)).max(60),
            );
        case 'date':
        case 'datetime':
            return z.preprocess(
                (v) => {
                    if (v === '' || v === null || v === undefined) return undefined;
                    if (v instanceof Date) return v;
                    if (field.timeZone === 'Asia/Kolkata') return parseAdminIstDateTime(v);
                    const text = String(v);
                    const date = new Date(text);
                    // JS Date otherwise silently rolls 31 February into March.
                    if (field.type === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(text) &&
                        (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== text)) return new Date(NaN);
                    return date;
                },
                z.date().optional(),
            );
        case 'reference':
            return z
                .string()
                .max(40)
                .optional()
                .refine((v) => v === undefined || v === '' || /^[0-9a-f]{24}$/i.test(v), 'Choose a valid reference')
                .transform((v) => (v && Types.ObjectId.isValid(v) ? v.toLowerCase() : undefined));
        case 'url':
            /**
             * Normalised as well as validated: an editor typing `example.org`
             * gets `https://example.org` stored rather than a value that is kept
             * but never rendered as a link.
             */
            return z.preprocess(
                (v) => {
                    if (typeof v !== 'string' || v.trim() === '') return undefined;
                    return safeWebUrl(v) ?? 'INVALID_URL';
                },
                field.required
                    ? z
                        .string(`${field.label} is required`)
                        .refine((v) => v !== 'INVALID_URL', 'Enter a full web address, e.g. https://example.org')
                    : z
                        .string()
                        .optional()
                        .refine(
                            (v) => v !== 'INVALID_URL',
                            'Enter a full web address, e.g. https://example.org',
                        ),
            );

        case 'image':
            /**
             * Matches `ImageRef`. A picked image with no URL is treated as
             * "cleared" rather than an error, so removing a logo works by
             * emptying the field.
             */
            return z.preprocess(
                (v) => {
                    if (!v || typeof v !== 'object') return undefined;
                    const candidate = v as Record<string, unknown>;
                    if (typeof candidate.url !== 'string' || candidate.url.trim() === '') {
                        return undefined;
                    }
                    return candidate;
                },
                imageRefSchema.optional(),
            );

        case 'gallery':
            return z.preprocess(
                (v) => (Array.isArray(v) ? v : []),
                z.array(galleryItemInputSchema).max(60, 'A gallery holds at most 60 items'),
            );

        case 'video':
            /**
             * Stored as the provider's embed URL so the public page can drop it
             * straight into an `iframe` without re-parsing. An unsupported URL is
             * rejected here rather than silently rendering a broken embed.
             */
            return z.preprocess(
                (v) => (typeof v === 'string' ? v.trim() : v),
                z
                    .string()
                    .max(500)
                    .optional()
                    .or(z.literal(''))
                    .transform((v) => (v ? (toEmbedUrl(v) ?? 'INVALID_VIDEO') : undefined))
                    .refine((v) => v !== 'INVALID_VIDEO', {
                        message: 'Use a YouTube or Vimeo link, or a direct video file URL',
                    }),
            );

        case 'json':
            return z.preprocess((v) => {
                if (typeof v !== 'string') return v;
                if (!v.trim()) return undefined;
                try {
                    return JSON.parse(v) as unknown;
                } catch {
                    return 'INVALID_JSON';
                }
            }, z.unknown().optional());
        case 'select':
            return field.required
                ? z.string().min(1, `${field.label} is required`)
                : z.string().optional().or(z.literal(''));
        case 'slug':
            return z
                .string()
                .min(2)
                .max(140)
                .regex(/^[a-z0-9][a-z0-9-]*$/, 'Use lowercase letters, numbers and hyphens');
        case 'richtext':
            /**
             * Sanitised before validation, not after: the length and required
             * checks must see what will actually be stored. `sanitizeRichText`
             * returns `undefined` for content that is visually blank (an editor
             * that was focused then cleared leaves `<p><br></p>` behind), so a
             * required field cannot be satisfied by empty markup.
             */
            return z.preprocess(
                (v) => sanitizeRichText(v, field.htmlPolicy ?? 'web') ?? '',
                field.required
                    ? z.string().min(1, `${field.label} is required`).max(200_000)
                    : z.string().max(200_000).optional().or(z.literal('')),
            );
        case 'textarea':
            return field.required
                ? z.string().min(1, `${field.label} is required`).max(200_000)
                : z.string().max(200_000).optional().or(z.literal(''));
        default:
            return field.required
                ? z.string().min(1, `${field.label} is required`).max(2000)
                : z.string().max(2000).optional().or(z.literal(''));
    }
}

/** Builds a Zod schema from the resource field configuration. */
export function buildResourceSchema(resource: AdminResource, mode: 'create' | 'update' = 'create') {
    const shape: Record<string, z.ZodTypeAny> = {};
    resource.fields
        .filter((field) => !field.readOnly)
        .forEach((field) => {
            shape[field.name] = mode==='update' && resource.model==='College' && field.name==='contact.website'
                // The server compares the exact existing value before checking a
                // changed site; unrelated edits need not rewrite legacy URLs.
                ? z.string().max(2000).optional()
                : resource.model === 'Redirect' && field.name === 'destination'
                ? z.string().trim().min(1).max(2000).refine((value) => safeInternalPath(value) !== null, 'Use a same-site destination path beginning with one slash.')
                : mode === 'update' && ((resource.model === 'CounsellingBooking' && (BOOKING_STUDENT_FIELDS as readonly string[]).includes(field.name)) || (resource.model==='Resource'&&(OFFICIAL_RESOURCE_LOCK_FIELDS as readonly string[]).includes(field.name)) || historicalEditableFields(resource.model).includes(field.name))
                    ? fieldSchema(field).optional()
                    : fieldSchema(field);
        });
    const schema = z.object(shape);
    if (resource.model !== 'Redirect') return schema;
    return schema.superRefine((values, ctx) => {
        const error = activeRedirectRuleError(values);
        if (error) ctx.addIssue({ code: 'custom', path: [error.field], message: error.message });
    });
}

/**
 * Field types whose schema turns an empty submission into `undefined`, which Zod
 * then drops from its output — making "cleared" indistinguishable from "absent".
 *
 * The generated form always submits every non-readOnly field, so absent means the
 * editor emptied it. These are written as an unset (see `setAdminDocValues`)
 * rather than skipped; otherwise removing a logo or a website would report
 * success and then reappear on reload.
 */
const CLEARABLE_TO_UNDEFINED = new Set<AdminField['type']>(['image', 'video', 'url']);

/** Converts dotted keys into a nested `$set` payload Mongoose understands. */
function toUpdatePayload(
    resource: AdminResource,
    values: Record<string, unknown>,
): Record<string, unknown> {
    const payload: Record<string, unknown> = {};

    resource.fields
        .filter((field) => !field.readOnly)
        .forEach((field) => {
            const raw = values[field.name];

            if (field.type === 'reference') {
                if (Object.hasOwn(values, field.name)) payload[field.name] = raw === '' ? undefined : raw;
                return;
            }

            if ((resource.model==='Resource'&&(OFFICIAL_RESOURCE_LOCK_FIELDS as readonly string[]).includes(field.name)) || (resource.model === 'Exam' && (EXAM_SCHEDULE_FIELDS as readonly string[]).includes(field.name)) || (resource.model === 'College' && historicalEditableFields(resource.model).includes(field.name)) || editorialPublicationDateFields(resource.model).includes(field.name) || isSourceClaimField(resource.model, field.name) || (resource.model === 'CounsellingBooking' && ([...BOOKING_SLOT_FIELDS, 'followUpAt'] as readonly string[]).includes(field.name))) {
                if (!Object.hasOwn(values, field.name)) return;
                if (raw === undefined || raw === '') {
                    payload[field.name] = undefined;
                    return;
                }
            }

            if (CLEARABLE_TO_UNDEFINED.has(field.type) && raw === undefined) {
                payload[field.name] = undefined;
                return;
            }

            if (raw === undefined) return;
            if (raw === '' && field.type !== 'boolean') {
                payload[field.name] = undefined;
                return;
            }
            if (raw === 'INVALID_JSON') throw new ConflictError(`${field.label} contains invalid JSON.`);
            payload[field.name] = raw;
        });

    return payload;
}

/* ------------------------------- queries --------------------------------- */

export interface AdminListQuery {
    q?: string;
    status?: string;
    page?: number;
    pageSize?: number;
    sort?: string;
    order?: 'asc' | 'desc';
    [key: string]: unknown;
}

export async function listResourceDocs(
    resource: AdminResource,
    query: AdminListQuery,
): Promise<Paginated<Record<string, unknown>>> {
    const model = modelFor(resource);

    const normalized = normalizeAdminListQuery(resource, query);
    const filter: FilterQuery<Record<string, unknown>> = {};
    if (normalized.q) {
        const rx = new RegExp(escapeRegex(normalized.q), 'i');
        filter.$or = resource.searchFields.map((field) => ({ [field]: rx }));
    }
    const status = adminStatusField(resource);
    if (status && normalized.status) filter[status.field] = normalized.status;

    const result = await paginateAdminDocs(model, {
        filter,
        page: normalized.page,
        pageSize: query.pageSize ?? 20,
        sort: adminServerSort(resource, normalized),
        projection: adminListProjection(resource),
    });

    const plain = toPlain(result);
    return { ...plain, items: plain.items.map(row => adminListViewRow(resource, row)) };
}

export async function getResourceDoc(
    resource: AdminResource,
    id: string,
): Promise<Record<string, unknown> | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    const model = modelFor(resource);
    const doc = await findAdminDocById(model, id, false, adminDetailProjection(resource));
    return doc ? adminDetailViewSnapshot(resource, toPlain(doc)) : null;
}

/** Reference options for the form pickers (bounded). */
export async function getReferenceOptions(
    actor: SessionActor,
    refModel: string,
    labelField: string,
    search?: string,
): Promise<{ label: string; value: string }[]> {
    const permission = referenceReadPermission(refModel, labelField);
    if (!permission) throw new NotFoundError('Unknown reference label.');
    if (!isStaff(actor) || !can(actor, permission)) throw new AuthorizationError();
    const rows = await listAdminReferenceOptions(refModel, labelField, search);

    return rows.map((row) => ({
        label: String(row[labelField] ?? row._id),
        value: String(row._id),
    }));
}

/* ------------------------------- mutations ------------------------------- */

/** Reviews are submitted user content. The dedicated moderation workflow
 * holds the review/college lease, validates approval, records moderator/time
 * and recomputes ratings. Generic CRUD must never bypass it. */
function requireGenericMutationWorkflow(resource: AdminResource): void {
    if (resource.model === 'Review') throw new ConflictError('Use the dedicated review moderation workflow. Submitted review content cannot be created, rewritten, deleted or restored through the generic editor.');
}


function requireLeadNotWithdrawn(resource: AdminResource, existing: Record<string, unknown>): void {
    if (resource.model === 'Lead' && existing.ownerWithdrawnAt !== undefined) {
        throw new ConflictError('This loan guidance enquiry was withdrawn by its owner and is read-only.');
    }
}

/**
 * Security-sensitive records are updated conditionally against the authorization
 * snapshot. A simultaneous publisher or role-manager change cannot make an
 * ordinary editor's previously authorised write affect newly protected content.
 */
function needsMutationGuard(resource: AdminResource): boolean {
    return ['College', 'Article', 'User', 'CounsellingBooking', 'Redirect', 'Exam', 'Lead', 'Resource'].includes(resource.model) || Boolean(editorialPublicationDateField(resource.model)) || hasSourceClaimPolicy(resource.model);
}

function mutationGuard(resource: AdminResource, existing: Record<string, unknown>,bulk=false): FilterQuery<Record<string, unknown>> | undefined {
    if (!needsMutationGuard(resource)) return undefined;
    // Match both the timestamp and authorization-relevant values. Explicit
    // field guards also cover a concurrent write within the same millisecond.
    const fields = resource.model === 'User'
        ? ['updatedAt', 'status', 'roles', 'extraPermissions', 'deniedPermissions', 'email', 'phone', 'isDeleted', 'adminAccessRevision', 'credentialVersion', 'selfClosedAt']
        : resource.model === 'CounsellingBooking' ? ['updatedAt', 'status', 'reservationRevision', 'user', 'lead', 'source', 'idempotencyKey', 'studentName', 'email', 'phone', 'courseInterest', ...BOOKING_SLOT_FIELDS]
        : resource.model === 'Redirect' ? ['updatedAt', 'status', 'source', 'destination', 'isRegex']
        : resource.model==='Resource'?['updatedAt','status','isDeleted','officialReference',...(!bulk&&hasOfficialResourceMarker(existing)?OFFICIAL_RESOURCE_LOCK_FIELDS:[])]
        : resource.model === 'Lead' ? ['updatedAt', 'status', 'source', 'user', 'isDeleted', 'ownerWithdrawnAt']
        : ['updatedAt', 'status', 'isVerified', 'isDeleted', ...sourceClaimGuardFields(resource.model), ...editorialPublicationDateFields(resource.model), ...examScheduleGuardFields(resource.model), ...examSourceIdentityGuardFields(resource.model), ...(resource.model === 'College' ? [...COLLEGE_HISTORICAL_LOCK_FIELDS,...COLLEGE_CONTACT_FIELDS] : [])];
    const guard:Record<string,unknown>=Object.fromEntries(fields.map((field) => { const value=historicalValue(existing,field); return [field,value===undefined?{$exists:false}:value]; }));
    if(resource.model==='Resource'){
        // Mongo's equality to null also matches a missing path. Preserve exact
        // scalar null access + marker presence without conflating ordinary rows.
        const exactTypes=fields.flatMap(field=>{
            const value=historicalValue(existing,field);
            if(value===null)return [{$eq:[{$type:'$'+field},'null']}];
            if(field==='officialReference'&&value&&typeof value==='object')return [{$eq:[{$type:'$'+field},Array.isArray(value)?'array':'object']}];
            return [];
        });
        if(exactTypes.length)guard.$expr={$and:exactTypes};
    }
    if(resource.model==='Exam'&&Object.hasOwn(existing,'sourceIdentityDraft')){
        const marker=existing.sourceIdentityDraft;
        const exactType=marker===null?'null':Array.isArray(marker)?'array':marker&&typeof marker==='object'?'object':typeof marker==='string'?'string':typeof marker==='boolean'?'bool':null;
        if(exactType)guard.$expr={$eq:[{$type:'$sourceIdentityDraft'},exactType]};
        else if(typeof marker==='number')guard.$expr={$isNumber:'$sourceIdentityDraft'};
    }
    return guard as FilterQuery<Record<string,unknown>>;
}


/** Copies denormalised names so listing cards stay populate-free. */
async function applyDenormalisation(
    resource: AdminResource,
    payload: Record<string, unknown>,
): Promise<void> {
    const setName = async (
        refField: string,
        refModel: string,
        labelField: string,
        targetField: string,
    ) => {
        if (!Object.hasOwn(payload, refField)) return;
        const id = payload[refField];
        if (id === undefined || id === null || id === '') { payload[targetField] = undefined; return; }
        if (typeof id !== 'string') return;
        const value = await findAdminFieldValue(refModel, id, labelField);
        if (value) payload[targetField] = value;
    };

    switch (resource.model) {
        case 'College':
            await setName('state', 'State', 'name', 'stateName');
            await setName('city', 'City', 'name', 'cityName');
            break;
        case 'Course':
            await setName('category', 'CourseCategory', 'name', 'categoryName');
            break;
        case 'Specialization':
            await setName('course', 'Course', 'name', 'courseName');
            break;
        case 'ExamDate':
            await setName('exam', 'Exam', 'shortName', 'examShortName');
            break;
        case 'Ranking':
            await setName('college', 'College', 'name', 'collegeName');
            break;
        case 'City':
            await setName('state', 'State', 'name', 'stateName');
            break;
        case 'LoanProduct':
            await setName('provider', 'LoanProvider', 'name', 'providerName');
            break;
        case 'NewsPost':
            await setName('targetExam', 'Exam', 'shortName', 'targetExamName');
            await setName('targetState', 'State', 'name', 'targetStateName');
            break;
        case 'Lead':
            await setName('assignedTo', 'Counsellor', 'name', 'assignedToName');
            break;
        case 'CounsellingBooking':
            if (Object.hasOwn(payload, 'counsellor') && !payload.counsellor) payload.counsellorName = undefined;
            else await setName('counsellor', 'Counsellor', 'name', 'counsellorName');
            break;
        case 'Resource':
            await setName('relatedExam', 'Exam', 'shortName', 'relatedExamName');
            break;
        default:
            break;
    }
}

/** Use the same live role definitions for target grants as for the calling actor. */
async function mutationPermissionResolver(resource: AdminResource, records: Record<string, unknown>[]) {
    if (resource.model !== 'User') return resolvePermissions;
    const roleRows = await readLiveRolePermissions(records.flatMap((record) => knownRoleKeys(record.roles)));
    return (roles: string[], extras: string[] = [], denied: string[] = []) =>
        resolveLiveAccess(roles, extras, denied, roleRows).permissions;
}

/** A historical assignee can remain on an unchanged/cancelled record. Check
 * only a genuinely new target; confirmed reservations also recheck atomically
 * at the transactional counsellor-row fence. */
async function validateNewCounsellorAssignment(resource:AdminResource,existing:Record<string,unknown>|null,payload:Record<string,unknown>):Promise<void>{
    const field=resource.model==='Lead'?'assignedTo':resource.model==='CounsellingBooking'?'counsellor':undefined;
    if(!field||!Object.hasOwn(payload,field))return;
    const next=payload[field],prior=existing?.[field];
    if(!next||String(next).toLowerCase()===String(prior??'').toLowerCase())return;
    if(typeof next!=='string'||!await getAssignableCounsellorById(next)){
        throw new ConflictError('The selected counsellor is not available for assignment. Choose an available active counsellor.');
    }
}

function validateActiveRedirect(resource: AdminResource, existing: Record<string, unknown> | null, patch: Record<string, unknown>) {
    if (resource.model !== 'Redirect') return;
    const error = activeRedirectRuleError({ ...existing, ...patch });
    if (error) throw new ConflictError(error.message);
}

export async function createResourceDoc(
    resource: AdminResource,
    values: Record<string, unknown>,
    actor: SessionActor,
): Promise<{ id: string; label: string; appointmentDispatch?: AppointmentDispatchTicket }> {
    requireGenericMutationWorkflow(resource);
    rejectOfficialResourceMarkerInput(resource.model,values);
    rejectExamSourceIdentityMarkerInput(resource.model,values);
    const model = modelFor(resource);

    const payload = toUpdatePayload(resource, values);
    if(resource.model==='College')protectHistoricalCollege(null,payload);
    authorizeReferenceChanges(actor, resource, null, payload);
    authorizeAdminMutation(actor, resource, null, payload, 'create', await mutationPermissionResolver(resource, [payload]));
    if(resource.model==='College')validateCollegeContactMutation(null,payload);
    if(resource.model==='Resource')validateOfficialResourceMutation(null,payload,'create');
    if(resource.model==='Ranking')protectHistoricalRanking(null,payload,'create');
    validateSourceClaimMutation(resource.model, null, payload);
    prepareEditorialPublicationDate(resource.model, null, payload, 'create');
    prepareExamSourceIdentityMutation(resource.model,null,payload,'create');
    prepareExamBaseScheduleMutation(resource.model,null,payload,'create');
    validateActiveRedirect(resource, null, payload);
    if (resource.model === 'CounsellingBooking') validateBookingHistoryMutation(null, payload);
    const reservation = resource.model === 'CounsellingBooking' ? bookingReservationForMutation(null, payload) : null;
    if (resource.model === 'CounsellingBooking') {
        prepareBookingPatch(null, payload, reservation);
        payload.reference = newAdminBookingReference();
        payload.source = 'admin_manual';
        if (reservation) payload.reservationRevision = newReservationRevision();
    }

    // auto slug when the resource has one and the field is empty
    if (resource.slugField && !payload[resource.slugField]) {
        const source = payload[resource.titleField];
        if (typeof source === 'string') payload[resource.slugField] = slugify(source);
    }

    if(!reservation)await validateNewCounsellorAssignment(resource, null, payload);
    await applyDenormalisation(resource, payload);

    if (resource.model === 'Course' || resource.model === 'College') {
        if (payload.status === 'published' && !payload.publishedAt) payload.publishedAt = new Date();
    }

    const write = (session?: ClientSession, counsellorName?: string) => {
        const fields = { ...payload, createdBy: actor.id, updatedBy: actor.id, ...(counsellorName ? { counsellorName } : {}) };
        return session ? createAdminDoc(model, fields, { session }) : createAdminDoc(model, fields);
    };
    const { doc, appointmentDispatch } = reservation ? await withConfirmedBookingReservation(reservation, undefined, async (session, counsellorName) => {
        const saved = await write(session, counsellorName);
        const receipt = await enqueueReservedAppointmentNotices(String(saved._id), session);
        return { doc: saved, appointmentDispatch: receipt.confirmation };
    }) : { doc: await write(), appointmentDispatch: undefined };
    // The transaction callback result is returned only after commit. Do not
    // expose a ticket created by a failed/retried transaction attempt.
    return { id: String(doc._id), label: String(doc[resource.titleField] ?? doc._id), ...(appointmentDispatch ? { appointmentDispatch } : {}) };
}

export async function updateResourceDoc(
    resource: AdminResource,
    id: string,
    values: Record<string, unknown>,
    actor: SessionActor,
): Promise<{ id: string; label: string; previous: Record<string, unknown>; appointmentDispatch?: AppointmentDispatchTicket }> {
    requireGenericMutationWorkflow(resource);
    rejectOfficialResourceMarkerInput(resource.model,values);
    rejectExamSourceIdentityMarkerInput(resource.model,values);
    const model = modelFor(resource);

    const existing = await findAdminDocById(model, id);
    if (!existing) throw new NotFoundError(`${resource.labelSingular} not found.`);

    const payload = toUpdatePayload(resource, values);
    if(resource.model==='College')protectHistoricalCollege(existing,payload);
    authorizeReferenceChanges(actor, resource, existing, payload);
    authorizeAdminMutation(actor, resource, existing, payload, 'update', await mutationPermissionResolver(resource, [existing, payload]));
    requireLeadNotWithdrawn(resource, existing);
    if(resource.model==='College')validateCollegeContactMutation(existing,payload);
    if(resource.model==='Resource')validateOfficialResourceMutation(existing,payload,'update');
    if(resource.model==='Ranking')protectHistoricalRanking(existing,payload,'update');
    validateSourceClaimMutation(resource.model, existing, payload);
    prepareEditorialPublicationDate(resource.model, existing, payload, 'update');
    prepareExamSourceIdentityMutation(resource.model,existing,payload,'update');
    prepareExamBaseScheduleMutation(resource.model,existing,payload,'update');
    validateActiveRedirect(resource, existing, payload);
    if (resource.model === 'User') {
        const emailChanged = Object.hasOwn(payload, 'email') && String(payload.email ?? '').trim().toLowerCase() !== String(existing.email ?? '').trim().toLowerCase();
        const phoneChanged = Object.hasOwn(payload, 'phone') && String(payload.phone ?? '').trim() !== String(existing.phone ?? '').trim();
        if (emailChanged) {
            const version = credentialVersion(existing.credentialVersion);
            if (version === null || version >= Number.MAX_SAFE_INTEGER) throw new ConflictError('The account credential version is invalid.');
            payload.emailVerified = null;
            payload.passwordReset = undefined;
            payload.emailVerification = undefined;
            payload.credentialVersion = version + 1;
        }
        if (phoneChanged) payload.phoneVerified = null;
    }

    if (resource.model === 'CounsellingBooking') validateBookingHistoryMutation(existing, payload);
    const reservation = resource.model === 'CounsellingBooking' ? bookingReservationForMutation(existing, payload) : null;
    const previousRevision = typeof existing.reservationRevision === 'string' ? existing.reservationRevision : undefined;
    let invalidateNotices = false;
    if (resource.model === 'CounsellingBooking') {
        prepareBookingPatch(existing, payload, reservation);
        const contactChanged = ['studentName', 'email', 'phone'].some(field => Object.hasOwn(payload, field)
            && String(payload[field] ?? '').trim() !== String(existing[field] ?? '').trim());
        invalidateNotices = isReservingBookingStatus(existing.status) && (contactChanged
            || (Object.hasOwn(payload, 'status') && !isReservingBookingStatus(payload.status)));
        if (reservation) payload.reservationRevision = newReservationRevision();
        else if (invalidateNotices) payload.reservationRevision = undefined;
    }
    if(!reservation)await validateNewCounsellorAssignment(resource, existing, payload);
    await applyDenormalisation(resource, payload);

    // Slug history is included in the same authorised/guarded write.
    let push: Record<string, unknown> | undefined;
    if (
        resource.slugField &&
        typeof payload[resource.slugField] === 'string' &&
        payload[resource.slugField] !== existing[resource.slugField] &&
        Array.isArray(existing.slugHistory)
    ) {
        push = { slugHistory: { slug: existing[resource.slugField], changedAt: new Date() } };
    }

    if (!editorialPublicationDateField(resource.model) && payload.status === 'published' && !existing.publishedAt) payload.publishedAt = new Date();

    const write = async (session?: ClientSession, counsellorName?: string) => {
        const matched = await setAdminDocValues(model, id, { ...payload, updatedBy: actor.id, ...(counsellorName ? { counsellorName } : {}) }, {
            guard: mutationGuard(resource, existing),
            push,
            ...(session ? { session } : {}),
        });
        if (!matched) throw new StaleDataError();
        return matched;
    };
    let appointmentDispatch: AppointmentDispatchTicket | undefined;
    if (reservation) {
        appointmentDispatch = (await withConfirmedBookingReservation(reservation, id, async (session, counsellorName) => {
            await write(session, counsellorName);
            await cancelLegacyAdminBookingNotices(id, session, previousRevision);
            const receipt = await enqueueReservedAppointmentNotices(id, session);
            return receipt.confirmation ?? null;
        })) ?? undefined;
    } else if (resource.model === 'User' && requiresRetainedOwner(existing, payload, 'update')) {
        await withRetainedRecoveryOwner(actor.id, [id], write);
    } else {
        await write();
        if (resource.model === 'CounsellingBooking' && invalidateNotices) {
            await cancelLegacyAdminBookingNotices(id, undefined, previousRevision).catch(() => logger.warn('booking.legacy_notice_cancel_failed', { bookingId: id }));
        }
    }

    const label = String(payload[resource.titleField] ?? existing[resource.titleField] ?? id);
    return { id, label, previous: existing, ...(appointmentDispatch ? { appointmentDispatch } : {}) };
}

export async function deleteResourceDoc(
    resource: AdminResource,
    id: string,
    actor: SessionActor,
): Promise<{ id: string; label: string; softDeleted: boolean }> {
    requireGenericMutationWorkflow(resource);
    if (resource.model === 'CounsellingBooking') throw new ConflictError('Booking history cannot be deleted. Record cancellation or the actual session outcome instead.');
    const model = modelFor(resource);

    const existing = await findAdminDocById(model, id);
    if (!existing) throw new NotFoundError(`${resource.labelSingular} not found.`);

    authorizeAdminMutation(actor, resource, existing, {}, 'delete', await mutationPermissionResolver(resource, [existing]));
    requireLeadNotWithdrawn(resource, existing);
    if(resource.model==='Ranking')protectHistoricalRanking(existing,{},'delete');
    const label = String(existing[resource.titleField] ?? id);

    if (resource.softDelete) {
        const write = async (session?: ClientSession) => {
            const matched = await setAdminDocValues(model, id, {
                isDeleted: true,
                deletedAt: new Date(),
                deletedBy: actor.id,
                status: resource.model === 'User' ? 'suspended' : 'archived',
            }, { guard: mutationGuard(resource, existing), ...(session ? { session } : {}) });
            if (!matched) throw new StaleDataError();
            return matched;
        };
        if (resource.model === 'User' && requiresRetainedOwner(existing, {}, 'delete')) {
            await withRetainedRecoveryOwner(actor.id, [id], write);
        } else {
            await write();
        }
        return { id, label, softDeleted: true };
    }

    await deleteAdminDoc(model, id);
    return { id, label, softDeleted: false };
}

export async function restoreResourceDoc(
    resource: AdminResource,
    id: string,
    actor: SessionActor,
): Promise<{ id: string }> {
    requireGenericMutationWorkflow(resource);
    if (!resource.softDelete) throw new ConflictError('This resource does not support restoration.');
    const model = modelFor(resource);
    const existing = await findAdminDocById(model, id, true);
    if (!existing) throw new NotFoundError(`${resource.labelSingular} not found.`);
    authorizeAdminMutation(actor, resource, existing, {}, 'restore', await mutationPermissionResolver(resource, [existing]));
    requireLeadNotWithdrawn(resource, existing);
    if(resource.model==='Resource')validateOfficialResourceMutation(existing,{},'restore');
    if(resource.model==='Ranking')protectHistoricalRanking(existing,{},'restore');
    validateSourceClaimMutation(resource.model, existing, {}, { restore: true });
    const restoredSchedule:Record<string,unknown>={};
    prepareEditorialPublicationDate(resource.model, existing, {}, 'restore');
    prepareExamSourceIdentityMutation(resource.model,existing,restoredSchedule,'restore');
    prepareExamBaseScheduleMutation(resource.model,existing,restoredSchedule,'restore');
    const matched = await setAdminDocValues(model, id, {
        isDeleted: false, deletedAt: null, deletedBy: null, updatedBy: actor.id, ...restoredSchedule,
    }, { guard: mutationGuard(resource, existing) });
    if (!matched) throw new StaleDataError();
    return { id };
}

export async function bulkUpdateStatus(
    resource: AdminResource,
    ids: string[],
    status: string,
    actor: SessionActor,
): Promise<number> {
    requireGenericMutationWorkflow(resource);
    ensureAdminStaff(actor);
    validateBulkAdminStatus(resource, status);
    if (resource.model === 'CounsellingBooking') {
        throw new ConflictError('Change booking statuses individually so reservation and appointment checks cannot be bypassed.');
    }
    const model = modelFor(resource);
    if (!needsMutationGuard(resource)) {
        return bulkSetAdminDocValues(model, ids, { status, updatedBy: actor.id });
    }

    // Preflight the entire batch, then restrict the write to records whose
    // authorization snapshot has not changed. No protected target is partially
    // mutated when any selected record fails authorization.
    const unique = [...new Set(ids)];
    const existing = await findAdminMutationDocs(model, unique, resource.model === 'Redirect' ? ['source', 'destination', 'isRegex'] : resource.model === 'Lead' ? ['source', 'user', 'ownerWithdrawnAt'] : resource.model==='Resource'?['officialReference'] : [...sourceClaimGuardFields(resource.model), ...editorialPublicationDateFields(resource.model), ...examScheduleGuardFields(resource.model), ...examSourceIdentityGuardFields(resource.model), ...(resource.model==='College'?[...COLLEGE_HISTORICAL_LOCK_FIELDS,...COLLEGE_CONTACT_FIELDS]:[])]);
    if (existing.length !== unique.length) throw new NotFoundError('One or more selected records no longer exist.');
    const resolveEffective = await mutationPermissionResolver(resource, existing);
    for (const record of existing) {
        authorizeAdminMutation(actor, resource, record, { status }, 'update', resolveEffective);
        requireLeadNotWithdrawn(resource, record);
        if(resource.model==='Resource')validateOfficialResourceMutation(record,{status},'bulk');
        if(resource.model==='Ranking')protectHistoricalRanking(record,{status},'bulk');
        validateSourceClaimMutation(resource.model, record, { status });
        prepareEditorialPublicationDate(resource.model, record, { status }, 'bulk');
        prepareExamSourceIdentityMutation(resource.model,record,{status},'bulk');
        prepareExamBaseScheduleMutation(resource.model,record,{status},'bulk');
        validateActiveRedirect(resource, record, { status });
    }
    const guard = {
        $or: existing.map((record) => ({ _id: record._id, ...mutationGuard(resource, record,true) })),
    };
    if (resource.model === 'User' && existing.some((record) => requiresRetainedOwner(record, { status }, 'update'))) {
        return withRetainedRecoveryOwner(actor.id, unique, (session) =>
            bulkSetAdminDocValues(model, unique, { status, updatedBy: actor.id }, guard, { session, requireAll: true }));
    }
    return bulkSetAdminDocValues(model, unique, { status, updatedBy: actor.id }, guard);
}

/**
 * Counts for the listing filter chips, cached for a minute per resource.
 *
 * `aggregateAdminStatusCounts` is a `$group` over the whole collection with no
 * `$match`, so it cannot use an index — it ran on every keystroke of a filter and
 * every page of every admin table. The chips are a navigation aid, so serving
 * them up to 60s stale is a straight win. Plain `Record<string, number>`, so the
 * data cache's JSON round trip is lossless.
 */
const loadStatusCounts = cached(
    async (resource: AdminResource): Promise<Record<string, number>> => {
        const model = modelFor(resource);
        const status = adminStatusField(resource);
        if (!status) return {};
        const rows = await aggregateAdminStatusCounts(model, status.field);
        return Object.fromEntries(rows.filter((row) => status.options.includes(row._id)).map((row) => [row._id, row.count]));
    },
    ['admin-status-counts-v2'],
    { tags: [CACHE_TAGS.adminCounts], revalidate: CACHE_TTL.short },
);

export async function countByStatus(resource: AdminResource): Promise<Record<string, number>> {
    return loadStatusCounts(resource);
}
