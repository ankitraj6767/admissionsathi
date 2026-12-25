'use server';

import { getCurrentActor } from '@/lib/auth/session';
import { readinessNoteSchema } from '@/schemas/application-readiness.schema';
import { saveOwnedReadinessNote } from '@/db/repositories/application-readiness.repository';
import { fail, succeed } from '@/lib/action-helpers';
import { logger } from '@/lib/logger';
import type { ActionResult } from '@/types/common';

const STALE_MESSAGE = 'This saved college or note is no longer current. Copy your draft, then reload the page and try again.';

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
