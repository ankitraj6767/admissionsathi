'use server';

import { getCurrentActor } from '@/lib/auth/session';
import { readinessNoteSchema } from '@/schemas/application-readiness.schema';
import { readOwnedReadinessNote, saveOwnedReadinessNote } from '@/db/repositories/application-readiness.repository';
import { fail, succeed } from '@/lib/action-helpers';
import { rateLimit } from '@/lib/rate-limit';
import { logger } from '@/lib/logger';
import type { ActionResult } from '@/types/common';

const STALE_MESSAGE = 'This saved college or note is no longer current. Check the latest account note before saving again.';

export async function saveReadinessNoteAction(input: unknown): Promise<ActionResult<{ note: string; revision: string }>> {
    try {
        const actor = await getCurrentActor();
        if (!actor) return fail('Sign in to save a private next step.', 'UNAUTHENTICATED');
        const parsed = readinessNoteSchema.safeParse(input);
        if (!parsed.success) return fail('Keep the note under 600 characters and reload the saved college if needed.', 'VALIDATION');
        const saved = await saveOwnedReadinessNote(actor.id, parsed.data);
        if (!saved) return fail(STALE_MESSAGE, 'CONFLICT');
        return succeed(saved, 'Private next step saved.');
    } catch {
        // Do not log note content, account details or database exception text.
        logger.warn('student.readiness_note_failed');
        return fail('Your note could not be saved. Keep your draft and try again.', 'INTERNAL');
    }
}

/** Read only the currently published, exact owned college note for an
 * explicit conflict recovery. No draft content is sent by this action. */
export async function reloadReadinessNoteAction(savedId: unknown): Promise<ActionResult<{ note: string; revision: string }>> {
    try {
        const actor = await getCurrentActor();
        if (!actor) return fail('Sign in to read your private next step.', 'UNAUTHENTICATED');
        if (typeof savedId !== 'string' || !/^[0-9a-f]{24}$/i.test(savedId)) return fail('This saved college or note is no longer current.', 'VALIDATION');
        if (!(await rateLimit({ key: 'readiness:note:reload', identifier: actor.id, limit: 30, windowSeconds: 60 })).success) {
            return fail('Too many note reloads. Keep your draft and try again in a minute.', 'RATE_LIMITED');
        }
        const note = await readOwnedReadinessNote(actor.id, savedId);
        return note ? succeed(note) : fail('Could not find a current note for this saved college. Keep your draft; check your saved items separately.', 'CONFLICT');
    } catch {
        logger.warn('student.readiness_note_reload_failed');
        return fail('Could not load the latest account note. Your draft is still here. Try again.', 'INTERNAL');
    }
}
