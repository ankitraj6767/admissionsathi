import 'server-only';
import { createHash } from 'node:crypto';

/** Hash the exact existing value, including absent versus empty. No edit or
 * normalization occurs during read; the revision travels only to its owner. */
export function readinessNoteRevision(note: string | null | undefined): string {
    return createHash('sha256').update(JSON.stringify(note === undefined ? [0] : note === null ? [1] : [2, note])).digest('hex');
}
