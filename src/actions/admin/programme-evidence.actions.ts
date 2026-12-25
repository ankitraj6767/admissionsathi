'use server';

import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/lib/auth/session';
import { runAction, succeed } from '@/lib/action-helpers';
import { CACHE_TAGS } from '@/lib/cache';
import { invalidateTags } from '@/lib/revalidate';
import { logger } from '@/lib/logger';
import { recordAudit } from '@/services/audit.service';
import { updateProgrammeEvidence, type ProgrammeEvidenceRow } from '@/services/admin/programme-evidence.service';
import type { ActionResult } from '@/types/common';

function auditUrl(value?: string): string | undefined {
    if (!value) return undefined;
    try {
        const parsed = new URL(value);
        if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return undefined;
        // Public citations may contain query parameters; do not copy tokens or
        // legacy URL query data into the audit log.
        return parsed.origin + parsed.pathname;
    } catch {
        return undefined;
    }
}

function snapshot(record: ProgrammeEvidenceRow): Record<string, unknown> {
    return {
        admissionStatus: record.admissionStatus,
        studyMode: record.studyMode,
        provenance: record.provenance ? {
            sourceId: record.provenance.sourceId,
            programmeSourceUrl: auditUrl(record.provenance.programmeSourceUrl),
            admissionsUrl: auditUrl(record.provenance.admissionsUrl),
            retrievedOn: record.provenance.retrievedOn,
            evidenceNote: record.provenance.evidenceNote,
        } : null,
    };
}

/** Server action validates actor, all fields and current version before saving. */
export async function updateProgrammeEvidenceAction(
    input: unknown,
): Promise<ActionResult<{ id: string; updatedAt: string | undefined }>> {
    return runAction({ action: 'admin.programme.evidence.update' }, async () => {
        const actor = await requirePermission('college.update');
        // The service independently checks staff and college.read before any DB read.
        const { previous, updated } = await updateProgrammeEvidence(actor, input);

        await recordAudit({
            actor,
            action: 'CollegeCourse.evidence.update',
            entity: 'CollegeCourse',
            entityId: updated.id,
            entityLabel: updated.collegeName + ' — ' + updated.courseName,
            previousValues: snapshot(previous),
            newValues: snapshot(updated),
        });

        try {
            revalidatePath('/admin/programmes');
            revalidatePath('/admin/programmes/' + updated.id);
            revalidatePath('/admin/catalogue-quality');
            // Expire dynamic data caches; never trigger public static-route regeneration.
            invalidateTags([CACHE_TAGS.adminCounts, CACHE_TAGS.colleges, CACHE_TAGS.college(updated.collegeSlug)]);
        } catch {
            logger.warn('admin.programme.cache_refresh_failed', { programmeId: updated.id });
        }

        return succeed({
            id: updated.id,
            updatedAt: updated.updatedAt,
        }, 'Programme evidence saved. Prebuilt public pages reflect changes after the next deployment.');
    });
}
