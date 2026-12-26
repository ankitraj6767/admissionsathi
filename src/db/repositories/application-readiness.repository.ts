import 'server-only';
import { Types } from 'mongoose';
import { connectToDatabase } from '@/db/connect';
import { College, CollegeCourse } from '@/db/models/college.model';
import { Course } from '@/db/models/course.model';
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
    applicationProgress?: unknown;
    evidenceRequests?: unknown;
}
export interface ReadinessLiveProgramme {
    _id: Types.ObjectId;
    courseName: string;
    specializationName?: string;
    level?: string;
    publicProgramme?: boolean;
    provenance?: { sourceId?: string; programmeSourceUrl?: string; admissionsUrl?: string; retrievedOn?: string };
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
        .select('_id entityId entityName note +applicationProgress +evidenceRequests')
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
            from: CollegeCourse.collection.name, localField: '_id', foreignField: 'college', as: 'currentProgrammes', let: { parentId: '$_id', parentName: '$name', parentSlug: '$slug' },
            pipeline: [
                { $match: { status: 'active' } },
                { $sort: { level: 1, courseName: 1, _id: 1 } },
                { $limit: 6 },
                { $lookup: { from: Course.collection.name, localField: 'course', foreignField: '_id', as: 'publishedCourseMatch', pipeline: [{ $match: { status: 'published', isDeleted: { $ne: true } } }, { $project: { _id: 1 } }] } },
                { $set: { publicProgramme: { $and: [{ $eq: [{ $size: '$publishedCourseMatch' }, 1] }, { $eq: [{ $type: '$course' }, 'objectId'] }, { $eq: [{ $type: '$college' }, 'objectId'] }, { $eq: ['$college', '$$parentId'] }, { $eq: ['$collegeName', '$$parentName'] }, { $eq: ['$collegeSlug', '$$parentSlug'] }, { $ne: [{ $ifNull: ['$isDeleted', false] }, true] }] } } },
                { $project: { publicProgramme: 1, courseName: 1, specializationName: 1, level: 1, 'provenance.admissionsUrl': 1, 'provenance.sourceId': 1, 'provenance.programmeSourceUrl': 1, 'provenance.retrievedOn': 1 } },
            ],
        } },
    ]).option({ maxTimeMS: 8_000 }).exec() : [];
    return { items, colleges, hasNext };
}

// Shared strict current owner/public identity boundary for refresh and save.
async function findCurrentOwnedNote(userId: string, savedId: string, expectedRevision?: string) {
    await connectToDatabase();
    const owned = await SavedItem.findOne({ _id: savedId, user: userId, entityType: 'college' })
        .select('_id entityId note').maxTimeMS(4_000).lean<ReadinessSavedCollege>().exec();
    if (!owned || (owned.note !== undefined && owned.note !== null && typeof owned.note !== 'string')
        || (expectedRevision !== undefined && readinessNoteRevision(owned.note) !== expectedRevision)) return null;
    const college = await College.exists({ _id: owned.entityId, ...PUBLIC_COLLEGE_FILTER, isDeleted: { $ne: true }, slug: /^[a-z0-9][a-z0-9-]{0,159}$/ }).maxTimeMS(4_000).exec();
    if (!college) return null;
    return owned;
}

/** Explicit, owner-only conflict recovery; no note mutation, no saved-row
 * identifiers or unrelated private data in the returned view. */
export async function readOwnedReadinessNote(userId: string, savedId: string): Promise<{ note: string; revision: string } | null> {
    const owned = await findCurrentOwnedNote(userId, savedId);
    return owned ? { note: typeof owned.note === 'string' ? owned.note : '', revision: readinessNoteRevision(owned.note) } : null;
}

/** Existing note field, owner + college + expected-note CAS. A stale note,
 * foreign row, vanished row or unavailable college gets the same result. */
export async function saveOwnedReadinessNote(userId: string, input: ReadinessNoteInput): Promise<{ note: string; revision: string } | null> {
    const owned = await findCurrentOwnedNote(userId, input.savedId, input.expectedRevision);
    if (!owned) return null;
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
