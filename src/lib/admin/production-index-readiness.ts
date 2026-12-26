import { EVIDENCE_REQUEST_INDEX, EVIDENCE_REQUEST_PARTIAL } from '@/lib/evidence-requests';
import { AuthorizationError, can, isStaff, type SessionActor } from '@/lib/auth/rbac';

export type IndexReadinessActor = Pick<SessionActor, 'roles' | 'permissions'>;
export type Key = Record<string, 1 | -1>;
export type IndexSpec = {
    model: string; name: string; key: Key; purpose: string; unique?: true; sparse?: true;
    expireAfterSeconds?: number; partialFilterExpression?: Record<string, unknown>;
};
const spec = (model: string, key: Key, purpose: string, options: Partial<Omit<IndexSpec, 'model' | 'key' | 'purpose'>> = {}): IndexSpec => (
    { model, key, purpose, name: Object.entries(key).map(([field, direction]) => field + '_' + direction).join('_'), ...options }
);
const unique = { unique: true } as const;
const sparseUnique = { unique: true, sparse: true } as const;

export const INDEX_READINESS_GROUPS = [
    {
        key: 'catalogue', label: 'Catalogue & exam calendar', specs: [
            spec('College', { slug: 1 }, 'Unique institution routes', unique),
            spec('College', { status: 1, isFeatured: -1, 'ranking.nirfOverall': 1, 'rating.overall': -1 }, 'Directory relevance', { name: 'directory_relevance_v1' }),
            spec('College', { status: 1, 'ranking.nirfOverall': 1 }, 'Ranked directory', { name: 'directory_rank_v1' }),
            spec('College', { updatedAt: -1, _id: 1 }, 'Admin college default order', { name: 'admin_college_default_order_v1' }),
            spec('CollegeCourse', { college: 1, course: 1, specialization: 1 }, 'Unique programme identity', unique),
            spec('CollegeCourse', { college: 1, status: 1, level: 1, courseName: 1 }, 'Active institution programmes', { name: 'college_programmes_active_v1' }),
            spec('Course', { slug: 1 }, 'Unique course routes', unique),
            spec('Course', { status: 1, displayOrder: 1, isFeatured: -1, collegeCount: -1 }, 'Course directory', { name: 'directory_default_v1' }),
            spec('Course', { displayOrder: 1, _id: 1 }, 'Admin course default order', { name: 'admin_course_default_order_v1' }),
            spec('Exam', { slug: 1 }, 'Unique exam routes', unique),
            spec('Exam', { displayOrder: 1, _id: 1 }, 'Admin exam default order', { name: 'admin_exam_default_order_v1' }),
            spec('ExamDate', { status: 1, startDate: 1 }, 'Upcoming exam dates', { name: 'upcoming_exam_dates_v1' }),
        ],
    },
    {
        key: 'identity', label: 'Account identity & recovery', specs: [
            spec('User', { email: 1 }, 'Unique account email', unique),
            spec('User', { 'passwordReset.tokenHash': 1 }, 'Unique private recovery capability', sparseUnique),
            spec('User', { 'passwordReset.delivery': 1, 'passwordReset.expiresAt': 1 }, 'Password recovery dispatch', { sparse: true }),
            spec('User', { 'emailVerification.delivery': 1, 'emailVerification.expiresAt': 1 }, 'Mailbox verification dispatch', { sparse: true }),
            spec('Role', { key: 1 }, 'Unique live role key', unique),
            spec('Account', { provider: 1, providerAccountId: 1 }, 'Unique OAuth provider account', unique),
            spec('Session', { expires: 1 }, 'Expired session cleanup', { expireAfterSeconds: 0 }),
            spec('VerificationToken', { identifier: 1, token: 1 }, 'Unique verification token identity', unique),
            spec('VerificationToken', { expires: 1 }, 'Expired token cleanup', { expireAfterSeconds: 0 }),
        ],
    },
    {
        key: 'communication', label: 'Newsletter & notification outbox', specs: [
            spec('NewsletterSubscription', { confirmationTokenHash: 1 }, 'Unique newsletter confirmation capability', sparseUnique),
            spec('NewsletterSubscription', { unsubscribeTokenHash: 1 }, 'Unique newsletter unsubscribe capability', sparseUnique),
            spec('NewsletterSubscription', { status: 1, confirmationDelivery: 1, requestedAt: 1, confirmationExpiresAt: 1 }, 'Pending opt-in dispatch work'),
            spec('NewsletterSubscription', { pendingCleanupAt: 1 }, 'Never-confirmed expired request cleanup', { expireAfterSeconds: 0, partialFilterExpression: { status: 'pending', retainsConsentHistory: false } }),
            spec('Notification', { dedupeKey: 1 }, 'Unique notification intents including appointment outbox', sparseUnique),
            spec('Notification', { state: 1, scheduledFor: 1 }, 'Due notification claims'),
            spec('Notification', { user: 1, readAt: 1, createdAt: -1 }, 'Account notification history'),
        ],
    },
    {
        key: 'booking-owner', label: 'Reservations & account-owned records', specs: [
            spec('CounsellingBooking', { idempotencyKey: 1 }, 'Unique booking request replay', { name: 'booking_idempotency', ...sparseUnique }),
            spec('CounsellingBooking', { counsellor: 1, status: 1, scheduledAt: 1 }, 'Reservation lookup (transaction fence remains required)', { name: 'counsellor_reservation_window_v1' }),
            spec('CounsellingBooking', { user: 1, scheduledAt: -1 }, 'Account booking history', { name: 'student_booking_history_v1' }),
            spec('SavedItem', { user: 1, entityType: 1, entityId: 1 }, 'Unique account saved item', unique),
            spec('SavedItem', { user: 1, createdAt: -1 }, 'Account saved item history'),
            spec('SavedItem', { entityType: 1, entityId: 1 }, 'Bounded aggregate evidence-request queue by college', { name: EVIDENCE_REQUEST_INDEX, partialFilterExpression: EVIDENCE_REQUEST_PARTIAL }),
            spec('PredictionSession', { user: 1 }, 'Account predictor history'),
            spec('ReviewSubmissionGuard', { expiresAt: 1 }, 'Expired review lease cleanup', { name: 'review_guard_expiry', expireAfterSeconds: 0 }),
        ],
    },
    {
        key: 'crm', label: 'CRM and follow-up work', specs: [
            spec('Lead', { idempotencyKey: 1 }, 'Unique lead request replay', sparseUnique),
            spec('Lead', { user: 1 }, 'Account enquiry history'),
            spec('Lead', { assignedTo: 1, status: 1, followUpAt: 1 }, 'Assigned lead follow-up'),
            spec('Lead', { followUpAt: 1 }, 'Recorded follow-up date'),
            spec('Lead', { phoneNormalized: 1, createdAt: -1 }, 'Recent duplicate detection', { name: 'recent_phone_duplicate_v1' }),
            spec('Lead', { createdAt: -1, _id: -1 }, 'Stable CRM chronological listing', { name: 'crm_recent_stable_v1' }),
        ],
    },
] as const;
export type IndexReadinessGroup = typeof INDEX_READINESS_GROUPS[number]['key'];
export const INDEX_INVENTORY_LIMIT = 64;

export function requireReadinessAccess(actor: IndexReadinessActor): void {
    if (!isStaff(actor) || !can(actor, 'integration.manage') || !can(actor, 'settings.manage')) throw new AuthorizationError();
}
export function readinessGroup(value: unknown) {
    return INDEX_READINESS_GROUPS.find(group => group.key === value);
}

type Metadata = Record<string, unknown>;
export type IndexCheckStatus = 'present' | 'missing' | 'review' | 'unknown';
export type IndexCheckRow = { expected: IndexSpec; status: IndexCheckStatus; detail: string };
export type Inventory = { records: Metadata[]; complete: boolean; collectionMissing?: boolean };
function isRecord(value: unknown): value is Metadata { return Boolean(value) && typeof value === 'object' && !Array.isArray(value); }
function sameKey(expected: Key, actual: unknown): boolean {
    return isRecord(actual) && JSON.stringify(Object.entries(expected)) === JSON.stringify(Object.entries(actual));
}
function canonical(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(canonical);
    if (isRecord(value)) return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
    return value;
}
function exactOptions(expected: IndexSpec, actual: Metadata): boolean {
    return (actual.unique === true) === (expected.unique === true)
        && (actual.sparse === true) === (expected.sparse === true)
        && actual.hidden !== true && actual.prepareUnique !== true
        && actual.expireAfterSeconds === expected.expireAfterSeconds
        && JSON.stringify(canonical(actual.partialFilterExpression)) === JSON.stringify(canonical(expected.partialFilterExpression))
        // Non-default collation or other specialized semantics are review-only.
        && actual.collation === undefined && actual.wildcardProjection === undefined && actual.clustered !== true && actual.storageEngine === undefined;
}

/** Compare exact declared names, key order and material constraint options; never return live metadata. */
export function assessIndex(expected: IndexSpec, inventory: Inventory | null): IndexCheckRow {
    if (!inventory) return { expected, status: 'unknown', detail: 'Inventory unavailable (permissions, connectivity or timeout). No absence inferred.' };
    if (inventory.collectionMissing) return { expected, status: 'missing', detail: 'MongoDB reported that this collection does not exist.' };
    const named = inventory.records.find(record => record.name === expected.name);
    if (named) {
        if (sameKey(expected.key, named.key) && exactOptions(expected, named)) return { expected, status: 'present', detail: 'Expected name, ordered keys and checked constraint options match.' };
        return { expected, status: 'review', detail: 'Expected name exists, but key order or checked options differ. Review with operator; do not recreate/drop automatically.' };
    }
    if (inventory.records.some(record => sameKey(expected.key, record.key))) return { expected, status: 'review', detail: 'Same ordered keys exist under another name. Review options and naming with operator.' };
    return inventory.complete
        ? { expected, status: 'missing', detail: 'Expected name and ordered keys not found in complete collection inventory.' }
        : { expected, status: 'unknown', detail: 'Inventory was bounded/truncated; absence cannot be established.' };
}

/** Compare policy against actual running Mongoose declarations before inspecting cluster state. */
export function declaredIndex(expected: IndexSpec, indexes: ReadonlyArray<readonly [unknown, unknown]>): boolean {
    return indexes.some(([key, opts]) => {
        if (!sameKey(expected.key, key) || !isRecord(opts)) return false;
        const name = typeof opts.name === 'string' ? opts.name : Object.entries(expected.key).map(([field, dir]) => field + '_' + dir).join('_');
        return name === expected.name && exactOptions(expected, opts);
    });
}
