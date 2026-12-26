import 'server-only';
import { connectToDatabase } from '@/db/connect';
import { SavedItem, type SavedItemDoc } from '@/db/models/system.model';
import { isSavedObjectId } from '@/lib/saved-catalogue';
import { isSavedPage, SAVED_PAGE_SIZE } from '@/lib/saved-pagination';

export type SavedPageRow = Pick<SavedItemDoc, '_id' | 'entityId' | 'entityType' | 'entityName' | 'createdAt'>;

export async function readOwnerSavedPage(userId: string, page: number): Promise<{ items: SavedPageRow[]; hasNext: boolean }> {
    if (!isSavedObjectId(userId) || !isSavedPage(page)) throw new Error('Invalid saved page scope');
    await connectToDatabase();
    // Positive projection: the row owner, note, and denormalized slug never
    // leave this read. Canonical public links are resolved independently.
    // No count query or arbitrary cursor/owner in the page URL.
    const rows = await SavedItem.find({ user: userId })
        .select('_id entityId entityType entityName createdAt')
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * SAVED_PAGE_SIZE).limit(SAVED_PAGE_SIZE + 1)
        .maxTimeMS(8_000).lean<SavedPageRow[]>().exec();
    return { items: rows.slice(0, SAVED_PAGE_SIZE), hasNext: rows.length > SAVED_PAGE_SIZE };
}
