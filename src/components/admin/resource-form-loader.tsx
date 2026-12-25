import { BOOKING_STUDENT_FIELDS, bookingStudentFieldsLocked } from '@/lib/admin/booking-confirmation';
import { ResourceForm } from './resource-form';
import { lockedReferenceFields } from '@/lib/admin/reference-access';
import type { SessionActor } from '@/lib/auth/rbac';
import { adminFormViewSnapshot } from '@/lib/admin/view-data';
import { getReferenceOptions } from '@/services/admin/crud.service';
import type { AdminResource } from '@/config/admin-resources';

/**
 * Server wrapper that loads reference-picker options before rendering the
 * client form, so the form never has to fetch on mount.
 */
export async function ResourceFormLoader({
  resource,
  actor,
  mode,
  docId,
  initialValues,
  publicUrl,
  canDelete,
}: {
  resource: AdminResource;
  actor: SessionActor;
  mode: 'create' | 'edit';
  docId?: string;
  initialValues: Record<string, unknown>;
  publicUrl?: string;
  canDelete: boolean;
}) {
  const locked = lockedReferenceFields(actor, resource);
  const fields = resource.model === 'CounsellingBooking' && mode === 'edit' && bookingStudentFieldsLocked(initialValues)
    ? resource.fields.map(field => (BOOKING_STUDENT_FIELDS as readonly string[]).includes(field.name) ? { ...field, readOnly: true, required: false, help: 'Original student submission. Recorded contact details cannot be rewritten here.' } : field)
    : resource.fields;
  const referenceFields = resource.fields.filter((field) => field.type === 'reference' && field.refModel && !locked.includes(field.name));
  // Restrict the snapshot before crossing the client boundary; not simply
  // hiding a control whose ID is still in the React Server Component payload.
  const initial = adminFormViewSnapshot({ ...resource, fields: resource.fields.filter(field => !locked.includes(field.name)) }, initialValues);

  const entries = await Promise.all(
    referenceFields.map(async (field) => {
      const options = await getReferenceOptions(actor, field.refModel!, field.refLabelField ?? 'name');
      return [field.name, options] as const;
    }),
  );

  return (
    <ResourceForm
      resource={{
        key: resource.key,
        label: resource.label,
        labelSingular: resource.labelSingular,
        fields,
        titleField: resource.titleField,
        slugField: resource.slugField,
      }}
      mode={mode}
      docId={docId}
      initialValues={initial}
      lockedReferenceFields={locked}
      referenceOptions={Object.fromEntries(entries)}
      publicUrl={publicUrl}
      canDelete={canDelete}
    />
  );
}
