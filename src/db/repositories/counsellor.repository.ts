import 'server-only';
import { EXCLUDE_DEMO_COUNSELLORS } from '@/config/demo-counsellors';
import { connectToDatabase } from '@/db/connect';
import { mintIntakeReference } from '@/lib/intake-reference';
import { Notification } from '@/db/models/system.model';
import { appointmentQueuedNoticeFilter } from '@/lib/counselling/appointment-notice';
import {
    CounsellingBooking,
    Counsellor,
    type CounsellingBookingDoc,
    type CounsellorDoc,
} from '@/db/models/counselling.model';
import {
    countDocs,
    findLean,
    findOneLean,
    listSlugRows,
    paginate,
    type SlugRow,
} from './base.repository';
import type { FilterQuery } from 'mongoose';
import type { PublicCounsellorDirectoryFields, PublicCounsellorProfile } from '@/lib/counselling/public-profile';
import type { Paginated } from '@/types/common';

/** Active, indexable and not soft-deleted — what the sitemap may advertise. */
const ACTIVE_SITEMAP_FILTER = {
    status: 'active',
    isDeleted: { $ne: true },
    'seo.noIndex': { $ne: true },
} as const;

export async function listCounsellors(options?: {
    limit?: number;
    featuredOnly?: boolean;
    acceptingOnly?: boolean;
}): Promise<CounsellorDoc[]> {
    return findLean<CounsellorDoc>(
        Counsellor,
        {
            status: 'active',
            isDeleted: { $ne: true },
            ...EXCLUDE_DEMO_COUNSELLORS,
            ...(options?.featuredOnly ? { isFeatured: true } : {}),
            ...(options?.acceptingOnly ? { isAcceptingLeads: true } : {}),
        },
        { sort: { displayOrder: 1, 'rating.average': -1 }, limit: options?.limit ?? 24 },
    );
}

/** Existing CRM picker eligibility/order, without private contact details,
 * meeting templates, availability, or other unrelated counsellor fields. */
export type LeadCounsellorPickerRow = Pick<CounsellorDoc, '_id' | 'name' | 'activeLeadCount' | 'isAcceptingLeads'>;
export function listLeadCounsellorOptions(): Promise<LeadCounsellorPickerRow[]> {
    return findLean<CounsellorDoc>(Counsellor, {
        status: 'active',
        isDeleted: { $ne: true },
        ...EXCLUDE_DEMO_COUNSELLORS,
    }, {
        sort: { displayOrder: 1, 'rating.average': -1 },
        limit: 60,
        projection: { _id: 1, name: 1, activeLeadCount: 1, isAcceptingLeads: 1 },
    });
}

/** Public discovery projection excludes private contacts, auth identity,
 * meeting templates, reservations, CRM counters and internal staff notes. */
const PUBLIC_COUNSELLOR_DIRECTORY_PROJECTION = {
    _id:0,name:1,slug:1,designation:1,bio:1,languages:1,specializations:1,experienceYears:1,
    'rating.average':1,'rating.count':1,sessionModes:1,freeSessionMinutes:1,isAcceptingLeads:1,isFeatured:1,status:1,isDeleted:1,
} as const;
export function listPublicCounsellorProfiles():Promise<PublicCounsellorDirectoryFields[]> {
    return findLean<CounsellorDoc>(Counsellor,{status:'active',isDeleted:{$ne:true},...EXCLUDE_DEMO_COUNSELLORS},{
        sort:{displayOrder:1,'rating.average':-1},limit:24,projection:PUBLIC_COUNSELLOR_DIRECTORY_PROJECTION,
    });
}

/** Named profile availability is evaluated on the server from only the
 * required public presentation and scheduling inputs. Actual mutations still
 * use the staff/booking repository's full authenticated read. */
export function getPublicCounsellorBySlug(slug:string):Promise<PublicCounsellorProfile|null> {
    return findOneLean<CounsellorDoc>(Counsellor,{slug,status:'active',isDeleted:{$ne:true},...EXCLUDE_DEMO_COUNSELLORS},{
        projection:{...PUBLIC_COUNSELLOR_DIRECTORY_PROJECTION,_id:1,availability:1,maxDailyBookings:1,qualifications:1,
            completedSessions:1,paidSessionMinutes:1,paidSessionFee:1,seo:1},
    });
}

export function listSelectedCounsellors(slugs: string[]): Promise<CounsellorDoc[]> {
    return findLean<CounsellorDoc>(
        Counsellor,
        { slug: { $in: slugs }, status: 'active', isDeleted: { $ne: true }, ...EXCLUDE_DEMO_COUNSELLORS },
        { sort: {}, limit: slugs.length },
    );
}

export async function getCounsellorBySlug(slug: string): Promise<CounsellorDoc | null> {
    return findOneLean<CounsellorDoc>(Counsellor, { slug, status: 'active', isDeleted: { $ne: true }, ...EXCLUDE_DEMO_COUNSELLORS });
}

export async function countCounsellors(filter: FilterQuery<CounsellorDoc> = {}): Promise<number> {
    return countDocs<CounsellorDoc>(Counsellor, filter);
}

/** Indexable counsellor profile slugs for the sitemap. */
export async function listCounsellorSitemapSlugs(limit: number): Promise<SlugRow[]> {
    return listSlugRows<CounsellorDoc>(
        Counsellor,
        { ...ACTIVE_SITEMAP_FILTER, ...EXCLUDE_DEMO_COUNSELLORS } as FilterQuery<CounsellorDoc>,
        { limit },
    );
}

export async function getCounsellorById(id: string): Promise<CounsellorDoc | null> {
    return findOneLean<CounsellorDoc>(Counsellor, { _id: id });
}

/**
 * Round-robin-ish assignment: picks the accepting counsellor with the fewest
 * active leads, preferring a category/state match when provided.
 */
/**
 * Counsellors who cover a given state.
 *
 * Falls back to the general active list when nobody is scoped to that state, so
 * the state counselling page always shows someone a student can actually book.
 */
export async function listCounsellorsForState(
    stateId: string,
    limit = 6,
): Promise<CounsellorDoc[]> {
    const scoped = await findLean<CounsellorDoc>(
        Counsellor,
        { status: 'active', isDeleted: { $ne: true }, focusStates: stateId, ...EXCLUDE_DEMO_COUNSELLORS } as FilterQuery<CounsellorDoc>,
        { sort: { displayOrder: 1, 'rating.average': -1 }, limit },
    );
    if (scoped.length > 0) return scoped;
    return listCounsellors({ limit });
}

/** Operational assignment lookup. Historical staff records remain readable in
 * admin inventory; only a new assignment needs an active non-demo target. */
export async function getAssignableCounsellorById(id:string):Promise<Pick<CounsellorDoc,'_id'|'name'>|null>{
    if(!/^[a-f0-9]{24}$/i.test(id))return null;
    return findOneLean<CounsellorDoc>(Counsellor,{_id:id,status:'active',isDeleted:{$ne:true},...EXCLUDE_DEMO_COUNSELLORS},{projection:{name:1}});
}

export async function pickCounsellorForAssignment(hint?: {
    categoryId?: string;
    stateId?: string;
}): Promise<CounsellorDoc | null> {
    await connectToDatabase();

    if (hint?.categoryId || hint?.stateId) {
        const preferred = await Counsellor.findOne({
            status: 'active',
            isDeleted: { $ne: true },
            isAcceptingLeads: true,
            ...EXCLUDE_DEMO_COUNSELLORS,
            $or: [
                ...(hint.categoryId ? [{ focusCategories: hint.categoryId }] : []),
                ...(hint.stateId ? [{ focusStates: hint.stateId }] : []),
            ],
        })
            .sort({ activeLeadCount: 1 })
            .lean<CounsellorDoc>()
            .exec();
        if (preferred) return preferred;
    }

    return Counsellor.findOne({ status: 'active', isDeleted: { $ne: true }, isAcceptingLeads: true, ...EXCLUDE_DEMO_COUNSELLORS })
        .sort({ activeLeadCount: 1 })
        .lean<CounsellorDoc>()
        .exec();
}

export async function incrementCounsellorLoad(id: string, delta = 1): Promise<void> {
    await connectToDatabase();
    await Counsellor.updateOne({ _id: id }, { $inc: { activeLeadCount: delta } }).exec();
}

/* ------------------------------- bookings -------------------------------- */

export async function generateBookingReference(): Promise<string> {
    return mintIntakeReference('BK');
}

export async function createBooking(
    data: Partial<CounsellingBookingDoc>,
): Promise<CounsellingBookingDoc> {
    await connectToDatabase();
    const created = await CounsellingBooking.create(data);
    return created.toObject() as CounsellingBookingDoc;
}

export async function listBookings(query: {
    status?: string;
    counsellorId?: string;
    userId?: string;
    from?: string;
    to?: string;
    page?: number;
    pageSize?: number;
}): Promise<Paginated<CounsellingBookingDoc>> {
    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = query.status;
    if (query.counsellorId) filter.counsellor = query.counsellorId;
    if (query.userId) filter.user = query.userId;
    if (query.from || query.to) {
        filter.scheduledAt = {
            ...(query.from ? { $gte: new Date(query.from) } : {}),
            ...(query.to ? { $lte: new Date(`${query.to}T23:59:59`) } : {}),
        };
    }

    return paginate<CounsellingBookingDoc>(CounsellingBooking, {
        filter,
        page: query.page,
        pageSize: query.pageSize ?? 20,
        sort: { createdAt: -1 },
    });
}

export async function getBookingById(id: string): Promise<CounsellingBookingDoc | null> {
    return findOneLean<CounsellingBookingDoc>(CounsellingBooking, { _id: id });
}

/** Idempotency guard: a resubmitted booking form returns the first booking. */
export async function findBookingByIdempotencyKey(
    key: string,
): Promise<CounsellingBookingDoc | null> {
    return findOneLean<CounsellingBookingDoc>(CounsellingBooking, {
        idempotencyKey: key,
    } as FilterQuery<CounsellingBookingDoc>);
}

export type OwnerBookingRecord = Pick<CounsellingBookingDoc, '_id' | 'reference' | 'type' | 'mode' | 'counsellorName' | 'scheduledAt' | 'durationMinutes' | 'preferredTimeLabel' | 'status' | 'meetingLink' | 'studentSummary' | 'reservationRevision' | 'updatedAt'>
    & { feedback?: { rating?: number } };

/** Strict owner-only student view. Internal notes, contacts, CRM/lead data,
 * reminder state and feedback comments are not needed for these controls. */
export async function listBookingsForUser(userId: string, limit = 50): Promise<OwnerBookingRecord[]> {
    if (!/^[a-f0-9]{24}$/i.test(userId)) throw new Error('Booking history unavailable');
    await connectToDatabase();
    return CounsellingBooking.find({ user: userId })
        .select('_id reference type mode counsellorName scheduledAt durationMinutes preferredTimeLabel status meetingLink studentSummary reservationRevision updatedAt feedback.rating')
        .sort({ scheduledAt: -1, _id: -1 }).limit(Math.max(1, Math.min(50, Number.isFinite(limit) ? Math.floor(limit) : 50)))
        .maxTimeMS(8_000).lean<OwnerBookingRecord[]>().exec();
}

/** Owner-only, student-facing export fields, with operational notes omitted. */
export async function listBookingsForUserExport(userId: string, limit = 200): Promise<CounsellingBookingDoc[]> {
    return findLean<CounsellingBookingDoc>(CounsellingBooking, { user: userId }, {
        sort: { scheduledAt: -1 }, limit,
        projection: 'reference type mode studentName phone email counsellorName courseInterest scheduledAt durationMinutes timezone status cancellationReason studentSummary feedback createdAt updatedAt',
    });
}

export async function updateBooking(
    id: string,
    update: Partial<CounsellingBookingDoc>,
): Promise<CounsellingBookingDoc | null> {
    await connectToDatabase();
    return CounsellingBooking.findByIdAndUpdate(id, { $set: update }, { new: true })
        .lean<CounsellingBookingDoc>()
        .exec();
}

export async function countBookings(filter: Record<string, unknown> = {}): Promise<number> {
    await connectToDatabase();
    return CounsellingBooking.countDocuments(filter).exec();
}

/**
 * Just the owner of a booking.
 * Callers use it to decide whether the current visitor may reschedule or cancel,
 * so it must stay a read of `user` only — never a full document.
 */
export async function findBookingOwner(
    id: string,
): Promise<{ id: string; userId?: string } | null> {
    const booking = await findOneLean<CounsellingBookingDoc>(
        CounsellingBooking,
        { _id: id },
        { projection: { user: 1 } },
    );
    if (!booking) return null;
    return { id: String(booking._id), userId: booking.user ? String(booking.user) : undefined };
}

// Compare-and-set using the actual scheduled date prevents concurrent stale changes
// and refuses completed/cancelled/no-show or past reservations. An exact
// owner-scoped unreserved request can be recovered even after its preference.
export async function updateUpcomingBooking(
    id: string,
    previousSchedule: Date | null | undefined,
    ownerId: string | undefined,
    update: Partial<CounsellingBookingDoc>,
    previousStatus?: string,
    previousRevision?: string,
    ownerSnapshot?: { updatedAt?: Date | null },
): Promise<CounsellingBookingDoc | null> {
    if (ownerId && (!ownerSnapshot || (previousStatus === 'requested' && previousRevision !== undefined))) return null;
    const requestedRecovery = Boolean(ownerId && ownerSnapshot && previousStatus === 'requested' && previousRevision === undefined);
    const validSchedule = previousSchedule instanceof Date && Number.isFinite(previousSchedule.getTime());
    if (requestedRecovery ? previousSchedule != null && !validSchedule : !validSchedule || previousSchedule!.getTime() <= Date.now()) return null;
    const expectedSchedule = requestedRecovery
        ? previousSchedule === undefined ? { $exists: false } : previousSchedule === null ? { $type: 10 } : { $eq: previousSchedule }
        : { $eq: previousSchedule, $gt: new Date() };
    const updatedGuard = ownerSnapshot ? ownerSnapshot.updatedAt === undefined ? { $exists: false }
        : ownerSnapshot.updatedAt === null ? { $type: 10 } : { $eq: ownerSnapshot.updatedAt } : undefined;
    await connectToDatabase();
    return CounsellingBooking.findOneAndUpdate({
        _id: id, ...(ownerId ? { user: ownerId } : {}),
        status: { $in: ['requested', 'confirmed', 'rescheduled'], ...(previousStatus ? { $eq: previousStatus } : {}) },
        scheduledAt: expectedSchedule,
        ...(ownerSnapshot ? { updatedAt: updatedGuard } : {}),
        reservationRevision: previousRevision ?? { $exists: false },
    }, {
        $set: Object.fromEntries(Object.entries(update).filter(([field]) => !['reservationRevision', 'meetingLink'].includes(field))),
        $unset: { reservationRevision: '', meetingLink: '' },
    }, { new: true }).lean<CounsellingBookingDoc>().exec();
}

/** Cancel only the previous exact revision, never a concurrently reconfirmed slot. */
export async function cancelQueuedBookingAppointmentNotices(bookingId: string, revision?: string): Promise<void> {
    await connectToDatabase();
    await Notification.updateMany(appointmentQueuedNoticeFilter(bookingId, revision),
        { $set: { state: 'cancelled', lastError: 'Previous appointment changed or cancelled' } }).exec();
}

/** Atomic first rating: only the owning student can rate a completed session. */
export async function setBookingFeedback(
    id: string,
    ownerId: string,
    feedback: { rating: number; comment?: string; submittedAt: Date },
): Promise<CounsellingBookingDoc | null> {
    await connectToDatabase();
    return CounsellingBooking.findOneAndUpdate({
        _id: id, user: ownerId, status: 'completed',
        'feedback.rating': { $exists: false },
    }, { $set: { feedback } }, { new: true }).lean<CounsellingBookingDoc>().exec();
}

/** Atomically fold in one accepted rating so simultaneous distinct sessions do
 * not overwrite each other's counsellor counts. */
export async function addCounsellorRating(counsellorId: string, rating: number): Promise<void> {
    await connectToDatabase();
    const count = { $ifNull: ['$rating.count', 0] };
    const average = { $ifNull: ['$rating.average', 0] };
    await Counsellor.updateOne({ _id: counsellorId }, [{
        $set: {
            'rating.count': { $add: [count, 1] },
            'rating.average': { $divide: [{ $add: [{ $multiply: [average, count] }, rating] }, { $add: [count, 1] }] },
        },
    }]).exec();
}

/** Slots already taken for a counsellor in a half-open date range. */
export async function bookedSlotsInRange(counsellorId: string, start: Date, end: Date): Promise<{ scheduledAt: Date; durationMinutes: number }[]> {
    await connectToDatabase();

    // Only actual reserved statuses block preferred request times. Include a
    // possible preceding-day overlap (admin reservation duration max 240 min).
    // No student or meeting/contact fields leave this read.
    const rows = await CounsellingBooking.find({
        counsellor: counsellorId,
        scheduledAt: { $gte: new Date(start.getTime() - 240 * 60_000), $lt: end },
        status: { $in: ['confirmed', 'rescheduled'] },
    })
        .select({ _id: 0, scheduledAt: 1, durationMinutes: 1 })
        .sort({ scheduledAt: 1 })
        .limit(1601)
        .maxTimeMS(4000)
        .lean<{ scheduledAt: Date; durationMinutes: number }[]>()
        .exec();
    if (rows.length > 1600) throw new Error('Counsellor reservation read exceeded its bound.');
    return rows;
}
