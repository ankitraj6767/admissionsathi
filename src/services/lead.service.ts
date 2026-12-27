import 'server-only';
import { Types } from 'mongoose';
import { findCollegeNameBySlug } from '@/db/repositories/college.repository';
import { findCourseBySlugOrId } from '@/db/repositories/course.repository';
import { findExamNameBySlug } from '@/db/repositories/exam.repository';
import { findCityNameById, findStateNameById } from '@/db/repositories/geo.repository';
import {
    addLeadActivity,
    createLead,
    findLeadByIdempotencyKey,
    findRecentDuplicate,
    generateLeadReference,
    normalizePhone,
} from '@/db/repositories/lead.repository';
import {
    incrementCounsellorLoad,
    pickCounsellorForAssignment,
} from '@/db/repositories/counsellor.repository';
import { getSettings, readLeadAutoAssignmentEnabled, readString } from '@/services/settings.service';
import { queueNotification } from '@/services/notification.service';
import { recordAudit } from '@/services/audit.service';
import { clientFingerprint } from '@/lib/rate-limit';
import { ConflictError } from '@/lib/action-helpers';
import { logger } from '@/lib/logger';
import { scopedIntakeRetryKey, isLegacyIntakeRetryKey } from '@/lib/public-intake-guard';
import { INTAKE_REFERENCE_ATTEMPTS, isIntakeDuplicateKey } from '@/lib/intake-reference';
import { safeLeadAttribution } from '@/lib/intake-attribution';
import type { LeadFormInput } from '@/schemas/lead.schema';
import type { LeadDoc } from '@/db/models/lead.model';

/** Safely converts an id string coming from a form into an ObjectId. */
function toObjectId(value?: string): Types.ObjectId | undefined {
    if (!value || !Types.ObjectId.isValid(value)) return undefined;
    return new Types.ObjectId(value);
}

export interface CreateLeadResult {
    lead: LeadDoc;
    isDuplicate: boolean;
    assignedCounsellorName?: string;
}

/** Simple, explainable lead score used to prioritise follow-ups. */
function scoreLead(input: {
    hasEmail: boolean;
    hasCourse: boolean;
    hasState: boolean;
    source: string;
    preferredTime?: string;
}): number {
    let score = 40;
    if (input.hasEmail) score += 15;
    if (input.hasCourse) score += 15;
    if (input.hasState) score += 10;
    if (input.preferredTime && input.preferredTime !== 'anytime') score += 5;
    if (['predictor_submission', 'brochure_download', 'college_enquiry'].includes(input.source)) {
        score += 15;
    }
    return Math.min(100, score);
}

/**
 * Creates a lead from any public form.
 * Handles idempotency, duplicate detection, counsellor assignment, activity
 * timeline and acknowledgement notifications.
 */
export async function createLeadFromForm(
    input: LeadFormInput & { userId?: string; predictionSessionId?: string },
    options: { notifyStudent?: boolean; scope?: 'booking' | 'loan'; legacyKey?: string } = {},
): Promise<CreateLeadResult> {
    // Predictor's independently authorized capture key must remain exact
    // for its session/lead CAS. All other public retry identifiers are hashed
    // under the actual intake purpose and never accepted as stored keys.
    const predictor = input.predictionSessionId !== undefined;
    if (predictor && (input.source !== 'predictor_submission' || !/^pred1_[a-f0-9]{48}$/.test(input.idempotencyKey))) {
        throw new ConflictError('Unable to reuse this enquiry request. Please start a new enquiry.');
    }
    const key = predictor ? input.idempotencyKey : scopedIntakeRetryKey(`lead:${options.scope ?? 'public'}:${input.source}`, input.idempotencyKey);
    const legacyKey = options.legacyKey ?? input.idempotencyKey;
    const lookup = (candidate: string) => findLeadByIdempotencyKey(candidate).catch(() => {
        throw new Error('Enquiry receipt could not be confirmed. Retry the same details.');
    });
    const readReplay = async (): Promise<CreateLeadResult | null> => {
        const existing = await lookup(key)
            ?? (!predictor && isLegacyIntakeRetryKey(legacyKey) ? await lookup(legacyKey) : null);
        if (!existing) return null;
        if ((existing.user ? String(existing.user) : undefined) !== input.userId
            || (existing.predictionSession ? String(existing.predictionSession) : undefined) !== input.predictionSessionId
            || existing.source !== input.source
            || existing.phoneNormalized !== normalizePhone(input.phone)
            || (existing.email ?? '').trim().toLowerCase() !== (input.email ?? '').trim().toLowerCase()) {
            throw new ConflictError('Unable to reuse this enquiry request. Please start a new enquiry.');
        }
        if (existing.source === 'loan_enquiry' && existing.ownerWithdrawnAt !== undefined) {
            throw new ConflictError('This earlier loan guidance enquiry was withdrawn. Start a new enquiry only if you want guidance again.');
        }
        return { lead: existing, isDuplicate: Boolean(existing.isDuplicate), assignedCounsellorName: existing.assignedToName };
    };
    const existing = await readReplay();
    if (existing) return existing;

    const settings = await getSettings();
    const { ipHash, userAgent } = await clientFingerprint();
    const phoneNormalized = normalizePhone(input.phone);

    // 2. Resolve human-readable denormalised names for the CRM.
    const [state, city, course, college, exam] = await Promise.all([
        input.stateId && toObjectId(input.stateId) ? findStateNameById(input.stateId) : null,
        input.cityId && toObjectId(input.cityId) ? findCityNameById(input.cityId) : null,
        // The course field may carry a slug or an id; an unparsable id casts to a
        // Mongo error, which is not worth failing the whole submission for.
        input.courseInterest
            ? findCourseBySlugOrId(input.courseInterest).catch(() => null)
            : null,
        input.collegeSlug ? findCollegeNameBySlug(input.collegeSlug) : null,
        input.examSlug ? findExamNameBySlug(input.examSlug) : null,
    ]);

    // 3. Duplicate detection (same phone in the last 24h).
    const [duplicate, autoAssign] = await Promise.all([
        findRecentDuplicate(phoneNormalized, 24),
        readLeadAutoAssignmentEnabled(),
    ]);

    // 4. Counsellor assignment. The private operational toggle is read live
    // (never inferred from the public settings cache).
    const counsellor = autoAssign
        ? await pickCounsellorForAssignment({ stateId: state?._id ? String(state._id) : undefined })
        : null;

    const utm = safeLeadAttribution(input.utm);
    const payload: Partial<LeadDoc> = {
        user: toObjectId(input.userId),
        predictionSession: toObjectId(input.predictionSessionId),
        name: input.name,
        phone: input.phone,
        phoneNormalized,
        email: input.email || undefined,
        state: toObjectId(input.stateId),
        stateName: state?.name,
        city: toObjectId(input.cityId),
        cityName: city?.name,
        courseInterest: course?._id,
        courseInterestName: course?.name ?? (input.courseInterest || undefined),
        collegeInterest: college?._id,
        collegeInterestName: college?.name,
        examInterest: exam?._id,
        examInterestName: exam?.name,
        message: input.message || undefined,
        preferredTimeLabel: input.preferredTime || undefined,
        source: input.source,
        sourceDetail: input.sourceDetail,
        campaign: utm?.campaign,
        utm,
        assignedTo: counsellor?._id,
        assignedToName: counsellor?.name,
        assignedAt: counsellor ? new Date() : undefined,
        status: 'new',
        priority: duplicate ? 'high' : 'medium',
        score: scoreLead({
            hasEmail: Boolean(input.email),
            hasCourse: Boolean(input.courseInterest),
            hasState: Boolean(input.stateId),
            source: input.source,
            preferredTime: input.preferredTime,
        }),
        consent: {
            given: input.consent,
            givenAt: new Date(),
            ipHash,
            textVersion: readString(settings, 'legal.consentVersion', 'v1'),
        },
        duplicateOf: duplicate?._id,
        isDuplicate: Boolean(duplicate),
        idempotencyKey: key,
        userAgent: userAgent.slice(0, 400),
    };
    let lead: LeadDoc | undefined;
    for (let attempt = 0; attempt < INTAKE_REFERENCE_ATTEMPTS; attempt++) {
        try {
            lead = await createLead({ ...payload, reference: await generateLeadReference() });
            break;
        } catch (error) {
            if (!isIntakeDuplicateKey(error)) throw new Error('Enquiry receipt could not be confirmed. Retry the same details.');
            const winner = await readReplay();
            if (winner) return winner;
            // A different first-write can collide on the random short
            // reference. Retry insertion with the same bound key only.
        }
    }
    if (!lead) throw new ConflictError('Enquiry receipt could not be confirmed. Retry the same details.');
    const reference = lead.reference;

    if (counsellor) {
        try { await incrementCounsellorLoad(String(counsellor._id), 1); }
        catch { logger.warn('lead.assignment_counter_failed'); }
    }

    await addLeadActivity({
        lead: lead._id,
        type: 'created',
        title: `Lead captured from ${input.source.replace(/_/g, ' ')}`,
        detail: input.message,
        isInternal: true,
    }).catch(() => logger.warn('lead.timeline_failed'));

    if (counsellor) {
        await addLeadActivity({
            lead: lead._id,
            type: 'assignment',
            title: `Assigned to ${counsellor.name}`,
            toValue: counsellor.name,
            isInternal: true,
        }).catch(() => logger.warn('lead.assignment_timeline_failed'));
    }

    // 5. Acknowledgements (queued, never blocking the response).
    const supportPhone = readString(settings, 'contact.phone', '');

    // Variables for the admin-managed `lead.acknowledgement` templates. The inline
    // title/body below stay as the fallback for when no active template exists.
    const ackVariables = {
        name: input.name,
        reference,
        counsellorName: counsellor?.name ?? 'A counsellor',
        supportPhone,
    };

    if (options.notifyStudent !== false && input.email) {
        await queueNotification({
            event: 'lead.acknowledgement',
            channel: 'email',
            to: input.email,
            title: 'We received your counselling request',
            body: `Hi ${input.name}, thanks for reaching out to Admission Sathi. Your reference number is ${reference}. ${counsellor ? `Assigned counsellor: ${counsellor.name}. Response timing may vary.` : 'Our team has received your request. Response timing may vary.'
                } Need help sooner? Call ${supportPhone}.`,
            actionUrl: '/counselling',
            variables: ackVariables,
            dedupeKey: `lead-ack-email-${lead._id}`,
        });
    }

    if (options.notifyStudent !== false) await queueNotification({
        event: 'lead.acknowledgement',
        channel: 'whatsapp',
        to: input.phone,
        title: 'Admission Sathi',
        body: `Hi ${input.name}, your free counselling request (${reference}) was received. This is not a confirmed session; response timing may vary. — Admission Sathi`,
        variables: ackVariables,
        dedupeKey: `lead-ack-wa-${lead._id}`,
    });

    await queueNotification({
        event: 'lead.new_internal',
        channel: 'in_app',
        audience: 'staff',
        title: `New lead: ${input.name}`,
        body: `${input.phone} • ${input.courseInterest || 'No course selected'} • ${input.source}`,
        actionUrl: `/admin/leads/${lead._id}`,
        dedupeKey: `lead-internal-${lead._id}`,
    });

    await recordAudit({
        action: 'lead.create',
        entity: 'Lead',
        entityId: String(lead._id),
        entityLabel: reference,
        newValues: { source: input.source, assignedTo: counsellor?.name, isDuplicate: Boolean(duplicate) },
    });

    logger.info('lead.created', {
        source: input.source,
        duplicate: Boolean(duplicate),
    });

    return {
        lead,
        isDuplicate: Boolean(duplicate),
        assignedCounsellorName: counsellor?.name,
    };
}
