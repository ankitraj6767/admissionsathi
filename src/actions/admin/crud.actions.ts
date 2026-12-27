'use server';

import { revalidatePath, updateTag } from 'next/cache';
import { z } from 'zod';
import { getAdminResource } from '@/config/admin-resources';
import {
    bulkUpdateStatus,
    buildResourceSchema,
    createResourceDoc,
    deleteResourceDoc,
    getReferenceOptions,
    restoreResourceDoc,
    updateResourceDoc,
} from '@/services/admin/crud.service';
import { requirePermission } from '@/lib/auth/session';
import { ensureAdminStaff, prepareAdminMutationValues } from '@/lib/auth/admin-mutation';
import { recordAudit } from '@/services/audit.service';
import { referenceReadPermission, preserveOmittedReferenceFields } from '@/lib/admin/reference-access';
import { rejectOfficialResourceMarkerInput, preserveOmittedOfficialResourceFields } from '@/lib/admin/official-resource-mutation';
import { preserveOmittedSourceClaimFields } from '@/lib/admin/source-claims';
import { preserveOmittedEditorialDates } from '@/lib/admin/editorial-publication-date';
import { preserveOmittedHistoricalRankFields, historicalValue } from '@/lib/admin/historical-nirf-integrity';
import { EXAM_SCHEDULE_FIELDS, preserveOmittedExamScheduleFields, sameExamScheduleField } from '@/lib/admin/exam-base-schedule-mutation';
import {preserveOmittedExamSourceIdentityFields,rejectExamSourceIdentityMarkerInput} from '@/lib/admin/exam-source-identity-mutation';
import { NotFoundError, fail, runAction, succeed, zodFieldErrors } from '@/lib/action-helpers';
import { invalidateTags } from '@/lib/revalidate';
import { CACHE_TAGS } from '@/lib/cache';
import { scheduleAppointmentConfirmationDispatch } from '@/lib/counselling/appointment-dispatch-after';
import type { ActionResult } from '@/types/common';

function resourceOrThrow(key: string) {
    const resource = getAdminResource(key);
    if (!resource) throw new NotFoundError(`Unknown admin resource: ${key}`);
    return resource;
}

function revalidateResource(key: string, tags?: string[]) {
    // Do not serve an old permanent redirect after an administrator changes it.
    if (key === 'redirects') updateTag(CACHE_TAGS.redirects);
    revalidatePath(`/admin/${key}`);
    if (key === 'counselling') revalidatePath('/dashboard/bookings');
    // `adminCounts` covers the cached sidebar badges, dashboard tiles and listing
    // status chips, so a write is reflected in them immediately instead of after
    // their short TTL expires.
    invalidateTags([...(tags ?? []), CACHE_TAGS.adminCounts]);
}

/** Meeting URLs may contain join passcodes; audit whether one was supplied, not its secret. */
function auditResourceValues(model: string, values: Record<string, unknown>): Record<string, unknown> {
    if (model !== 'CounsellingBooking' || !Object.hasOwn(values, 'meetingLink')) return values;
    return { ...values, meetingLink: values.meetingLink ? '[meeting link recorded]' : undefined };
}

/** Create a document for any registered admin resource. */
export async function createResourceAction(
    resourceKey: string,
    values: Record<string, unknown>,
): Promise<ActionResult<{ id: string }>> {
    return runAction({ action: `admin.${resourceKey}.create` }, async () => {
        const resource = resourceOrThrow(resourceKey);
        const actor = await requirePermission(resource.permissions.create);
        ensureAdminStaff(actor);
        rejectOfficialResourceMarkerInput(resource.model,values);
        rejectExamSourceIdentityMarkerInput(resource.model,values);

        const parsed = buildResourceSchema(resource).safeParse(values);
        if (!parsed.success) {
            return fail('Please correct the highlighted fields.', 'VALIDATION', zodFieldErrors(parsed.error));
        }

        const data = preserveOmittedReferenceFields(resource, values, prepareAdminMutationValues(resource, values, parsed.data, 'create'));
        const { id, label, appointmentDispatch } = await createResourceDoc(resource, data, actor);
        scheduleAppointmentConfirmationDispatch(appointmentDispatch);

        await recordAudit({
            actor,
            action: `${resource.model}.create`,
            entity: resource.model,
            entityId: id,
            entityLabel: label,
            newValues: auditResourceValues(resource.model, data),
        });

        revalidateResource(resourceKey, resource.revalidateTags);
        return succeed({ id }, `${resource.labelSingular} created.`);
    });
}

/** Update a document for any registered admin resource. */
export async function updateResourceAction(
    resourceKey: string,
    id: string,
    values: Record<string, unknown>,
): Promise<ActionResult<{ id: string }>> {
    return runAction({ action: `admin.${resourceKey}.update`, context: { id } }, async () => {
        const resource = resourceOrThrow(resourceKey);
        const actor = await requirePermission(resource.permissions.update);
        ensureAdminStaff(actor);
        rejectOfficialResourceMarkerInput(resource.model,values);
        rejectExamSourceIdentityMarkerInput(resource.model,values);

        const parsed = buildResourceSchema(resource, 'update').safeParse(values);
        if (!parsed.success) {
            return fail('Please correct the highlighted fields.', 'VALIDATION', zodFieldErrors(parsed.error));
        }

        const data = preserveOmittedExamSourceIdentityFields(resource.model,values,preserveOmittedOfficialResourceFields(resource.model,values,preserveOmittedExamScheduleFields(resource.model, values, preserveOmittedHistoricalRankFields(resource.model, values, preserveOmittedEditorialDates(resource.model, values, preserveOmittedReferenceFields(resource, values, preserveOmittedSourceClaimFields(resource.model, values, prepareAdminMutationValues(resource, values, parsed.data, 'update'))))))));
        const { label, previous, appointmentDispatch } = await updateResourceDoc(resource, id, data, actor);
        scheduleAppointmentConfirmationDispatch(appointmentDispatch);

        const changedKeys = Object.keys(data).filter(
            (key) => resource.model==='Exam'&&(EXAM_SCHEDULE_FIELDS as readonly string[]).includes(key)
                ? !sameExamScheduleField(key,historicalValue(previous,key),data[key])
                : JSON.stringify(historicalValue(previous,key)) !== JSON.stringify(data[key]),
        );

        await recordAudit({
            actor,
            action: `${resource.model}.update`,
            entity: resource.model,
            entityId: id,
            entityLabel: label,
            previousValues: auditResourceValues(resource.model, Object.fromEntries(changedKeys.map((key) => [key, historicalValue(previous,key)]))),
            newValues: auditResourceValues(resource.model, Object.fromEntries(changedKeys.map((key) => [key, data[key]]))),
        });

        revalidateResource(resourceKey, resource.revalidateTags);
        revalidatePath(`/admin/${resourceKey}/${id}`);
        // Static detail files belong to a deployment. Do not turn an edit into
        // an on-demand regeneration of one page in a frozen catalog.
        if (resource.publicPath && ['news', 'counsellors'].includes(resourceKey)) {
            revalidatePath(resource.publicPath(previous));
        }

        return succeed({ id }, `${resource.labelSingular} updated.`);
    });
}

export async function deleteResourceAction(
    resourceKey: string,
    id: string,
): Promise<ActionResult<{ id: string; softDeleted: boolean }>> {
    return runAction({ action: `admin.${resourceKey}.delete`, context: { id } }, async () => {
        const resource = resourceOrThrow(resourceKey);
        const actor = await requirePermission(resource.permissions.delete);

        const result = await deleteResourceDoc(resource, id, actor);

        await recordAudit({
            actor,
            action: `${resource.model}.${result.softDeleted ? 'soft_delete' : 'delete'}`,
            entity: resource.model,
            entityId: id,
            entityLabel: result.label,
        });

        revalidateResource(resourceKey, resource.revalidateTags);
        return succeed(
            { id, softDeleted: result.softDeleted },
            result.softDeleted
                ? `${resource.labelSingular} archived. It can be restored from the archive filter.`
                : `${resource.labelSingular} deleted.`,
        );
    });
}

export async function restoreResourceAction(
    resourceKey: string,
    id: string,
): Promise<ActionResult<{ id: string }>> {
    return runAction({ action: `admin.${resourceKey}.restore`, context: { id } }, async () => {
        const resource = resourceOrThrow(resourceKey);
        const actor = await requirePermission(resource.permissions.update);

        await restoreResourceDoc(resource, id, actor);
        await recordAudit({
            actor,
            action: `${resource.model}.restore`,
            entity: resource.model,
            entityId: id,
        });

        revalidateResource(resourceKey, resource.revalidateTags);
        return succeed({ id }, `${resource.labelSingular} restored.`);
    });
}

const bulkSchema = z.object({
    ids: z.array(z.string().regex(/^[a-f0-9]{24}$/i)).min(1).max(200),
    status: z.string().min(1).max(40),
});

export async function bulkStatusAction(
    resourceKey: string,
    input: unknown,
): Promise<ActionResult<{ updated: number }>> {
    return runAction({ action: `admin.${resourceKey}.bulk_status` }, async () => {
        const resource = resourceOrThrow(resourceKey);
        const actor = await requirePermission(resource.permissions.update);
        const data = bulkSchema.parse(input);

        const updated = await bulkUpdateStatus(resource, data.ids, data.status, actor);

        await recordAudit({
            actor,
            action: `${resource.model}.bulk_status`,
            entity: resource.model,
            entityLabel: `${updated} records`,
            newValues: { status: data.status, ids: data.ids.length },
        });

        revalidateResource(resourceKey, resource.revalidateTags);
        return succeed({ updated }, `${updated} record(s) updated.`);
    });
}

/**
 * Used by the reference picker inputs.
 *
 * The guard is derived from whichever resource owns `refModel`, so a user who
 * can only manage exams cannot enumerate the lead or user collections through a
 * picker. An unregistered model is refused outright rather than defaulting to a
 * permissive check.
 */
export async function searchReferenceAction(
    refModel: string,
    labelField: string,
    search: string,
): Promise<ActionResult<{ options: { label: string; value: string }[] }>> {
    return runAction({ action: 'admin.reference.search', context: { refModel } }, async () => {
        // A permission to list a model is not permission to probe arbitrary
        // field names (including hidden credential fields) as search labels.
        const permission = referenceReadPermission(refModel, labelField);
        if (!permission) throw new NotFoundError('Unknown reference label.');
        const actor = await requirePermission(permission);
        ensureAdminStaff(actor);
        const query = z.string().max(100).parse(search);
        const options = await getReferenceOptions(actor, refModel, labelField, query);
        return succeed({ options });
    });
}
