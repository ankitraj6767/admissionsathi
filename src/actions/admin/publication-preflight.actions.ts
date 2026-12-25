'use server';

import { getAdminResource } from '@/config/admin-resources';
import { requirePermission } from '@/lib/auth/session';
import { ensureAdminStaff } from '@/lib/auth/admin-mutation';
import { fail, runAction, succeed } from '@/lib/action-helpers';
import { getResourceDoc } from '@/services/admin/crud.service';
import { boundedPublicationPayload, reviewPublication } from '@/services/admin/publication-preflight.service';
import { supportsPublicationReview, type PublicationReport } from '@/lib/admin/publication-preflight';
import type { ActionResult } from '@/types/common';

export async function previewPublicationAction(key: string, id: string, payload: unknown): Promise<ActionResult<PublicationReport>> {
    return runAction({ action: 'admin.publication.preflight' }, async () => {
        const resource = typeof key === 'string' && supportsPublicationReview(key) ? getAdminResource(key) : undefined;
        if (!resource || typeof id !== 'string' || !/^[a-f0-9]{24}$/i.test(id)) return fail('Record not found.', 'NOT_FOUND');
        await requirePermission(resource.permissions.read);
        const actor = await requirePermission(resource.permissions.update);
        ensureAdminStaff(actor);
        const values = boundedPublicationPayload(resource, payload);
        if (!values) return fail('Preview exceeds the supported size or format. Review fields directly.', 'VALIDATION');
        const stored = await getResourceDoc(resource, id);
        if (!stored) return fail('Record not found.', 'NOT_FOUND');
        return succeed(reviewPublication(resource, actor, stored, values));
    });
}
