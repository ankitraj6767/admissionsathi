import 'server-only';
import { Types } from 'mongoose';
import { connectToDatabase } from '@/db/connect';
import { College, CollegeCourse } from '@/db/models/college.model';
import { SavedItem } from '@/db/models/system.model';
import { PUBLIC_COLLEGE_FILTER } from '@/config/demo-catalog';
import { READINESS_PAGE_SIZE } from '@/lib/application-readiness';
import { readinessNoteRevision } from '@/lib/readiness-note';
import type { ReadinessNoteInput } from '@/schemas/application-readiness.schema';

export interface ReadinessSavedCollege {
    _id: Types.ObjectId;
    entityId: Types.ObjectId;
    entityName: string;
    note?: string | null;
}
export interface ReadinessLiveProgramme {
    _id: Types.ObjectId;
    courseName: string;
    specializationName?: string;
    level?: string;
    provenance?: { admissionsUrl?: string };
}
export interface ReadinessLiveCollege {
    _id: Types.ObjectId;
    name: string;
    slug: string;
    cityName?: string;
    stateName?: string;
    ownership?: string;
    status: string;
    isDeleted?: boolean;
    contact?: { website?: string };
    dataSourceNote?: string;
    currentProgrammes: ReadinessLiveProgramme[];
}

/** Strict private read: a database failure is not an empty shortlist. */
export async function readSavedReadinessPage(userId: string, page: number) {
    await connectToDatabase();
    const rows = await SavedItem.find({ user: userId, entityType: 'college' })
        .select('_id entityId entityName note')
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * READINESS_PAGE_SIZE).limit(READINESS_PAGE_SIZE + 1)
        .maxTimeMS(8_000).lean<ReadinessSavedCollege[]>().exec();
    const hasNext = rows.length > READINESS_PAGE_SIZE;
    const items = rows.slice(0, READINESS_PAGE_SIZE);
    const ids = items
        .filter(row => /^[0-9a-f]{24}$/i.test(String(row.entityId)))
        .map(row => new Types.ObjectId(String(row.entityId)));
    // One indexed identity join, only from the user's current bounded page.
    // Explicit current publication predicate; never link through stored slugs
    // or fallback name matching. Programme rows are bounded independently.
    const colleges = ids.length ? await College.aggregate<ReadinessLiveCollege>([
        { $match: { _id: { $in: ids }, ...PUBLIC_COLLEGE_FILTER, isDeleted: { $ne: true } } },
        { $project: { name: 1, slug: 1, cityName: 1, stateName: 1, ownership: 1, status: 1, isDeleted: 1, 'contact.website': 1, dataSourceNote: 1 } },
        { $lookup: {
            from: CollegeCourse.collection.name, localField: '_id', foreignField: 'college', as: 'currentProgrammes',
            pipeline: [
                { $match: { status: 'active' } },
                { $sort: { level: 1, courseName: 1, _id: 1 } },
                { $limit: 6 },
                { $project: { courseName: 1, specializationName: 1, level: 1, 'provenance.admissionsUrl': 1 } },
            ],
        } },
    ]).option({ maxTimeMS: 8_000 }).exec() : [];
    return { items, colleges, hasNext };
}

/** Existing note field, owner + college + expected-note CAS. A stale note,
 * foreign row, vanished row or unavailable college gets the same result. */
export async function saveOwnedReadinessNote(userId: string, input: ReadinessNoteInput): Promise<{ note: string; revision: string } | null> {
    await connectToDatabase();
    const owned = await SavedItem.findOne({ _id: input.savedId, user: userId, entityType: 'college' })
        .select('_id entityId note').maxTimeMS(4_000).lean<ReadinessSavedCollege>().exec();
    if (!owned || (owned.note !== undefined && owned.note !== null && typeof owned.note !== 'string')
        || readinessNoteRevision(owned.note) !== input.expectedRevision) return null;
    // Never expose or modify readiness for an institution that no longer has
    // a current public record. This is an owner-private note, not a public listing.
    const college = await College.exists({ _id: owned.entityId, ...PUBLIC_COLLEGE_FILTER, isDeleted: { $ne: true }, slug: /^[a-z0-9][a-z0-9-]{0,159}$/ }).maxTimeMS(4_000).exec();
    if (!college) return null;
    const previous = typeof owned.note === 'string' ? owned.note : '';
    // Explicit save without an edit does not trim/rewrite an older note.
    if (input.note === previous) return { note: previous, revision: readinessNoteRevision(owned.note) };
    const note = input.note.trim();
    const noteGuard = owned.note === undefined ? { $exists: false } : owned.note === null ? { $type: 10 } : owned.note;
    const result = await SavedItem.updateOne(
        { _id: owned._id, user: userId, entityType: 'college', entityId: owned.entityId, note: noteGuard },
        note ? { $set: { note } } : { $unset: { note: 1 } },
        { runValidators: true },
    ).exec();
    if (result.matchedCount !== 1) return null;
    return { note, revision: readinessNoteRevision(note || undefined) };
}
