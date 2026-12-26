import { BOOKING_STUDENT_FIELDS, bookingStudentFieldsLocked } from '@/lib/admin/booking-confirmation';
import { importedCollegeAttribution, COLLEGE_HISTORICAL_LOCK_FIELDS, canonicalHistoricalRanking, exactCanonicalHistoricalRanking, CANONICAL_RANKING_FIELDS } from '@/lib/admin/historical-nirf-integrity';
import { OFFICIAL_RESOURCE_LOCK_FIELDS } from '@/lib/official-resource-integrity';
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
  const historicalCollege = resource.model === 'College' && mode === 'edit' && importedCollegeAttribution(initialValues);
  const historicalRanking = resource.model === 'Ranking' && mode === 'edit' ? canonicalHistoricalRanking(initialValues) : undefined;
  const exactRanking = historicalRanking && exactCanonicalHistoricalRanking(initialValues,historicalRanking);
  const officialResource=resource.model==='Resource'&&mode==='edit'&&initialValues.officialResourceLocked===true;
  const fields = resource.fields.filter(field=>resource.model!=='Resource'||officialResource||field.group!=='Issuer reference').map(field => {
    if(officialResource&&(OFFICIAL_RESOURCE_LOCK_FIELDS as readonly string[]).includes(field.name))return {...field,readOnly:true,required:false,help:'Reviewed issuer-source reference. Local material, access flags and source identity cannot be edited here.'};
    const submittedBooking = resource.model === 'CounsellingBooking' && mode === 'edit' && bookingStudentFieldsLocked(initialValues) && (BOOKING_STUDENT_FIELDS as readonly string[]).includes(field.name);
    const importedIdentity = historicalCollege && (COLLEGE_HISTORICAL_LOCK_FIELDS as readonly string[]).includes(field.name);
    const pinnedRank = historicalRanking && ((exactRanking && (CANONICAL_RANKING_FIELDS as readonly string[]).includes(field.name)) || (field.name === 'status' && initialValues.status === 'active'));
    if(submittedBooking || importedIdentity || pinnedRank) return {...field,readOnly:true,required:false,help:submittedBooking?'Original student submission. Recorded contact details cannot be rewritten here.':'Reviewed historical NIRF source. Reconcile the source-linked record in catalogue review.'};
    return field;
  });
  const referenceFields = fields.filter((field) => !field.readOnly && field.type === 'reference' && field.refModel && !locked.includes(field.name));
  // Restrict the snapshot before crossing the client boundary; not simply
  // hiding a control whose ID is still in the React Server Component payload.
  const initial = adminFormViewSnapshot({ ...resource, fields: fields.filter(field => !locked.includes(field.name)) }, initialValues);
  for(const field of fields.filter(field=>field.readOnly&&field.type==='reference'&&!locked.includes(field.name))){
    // Historical references are displayed by their authorized denormalized
    // labels, not rendered as selectable IDs.
    initial[field.name]=typeof initialValues[field.name+'Name']==='string'?initialValues[field.name+'Name']:undefined;
  }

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
