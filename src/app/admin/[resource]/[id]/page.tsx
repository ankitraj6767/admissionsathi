import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminContentLoading } from '@/components/admin/admin-content-loading';
import { notFound } from 'next/navigation';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { ResourceFormLoader } from '@/components/admin/resource-form-loader';
import { ReviewModerationPanel } from '@/components/admin/review-moderation-panel';
import { AdminResourceReadonly } from '@/components/admin/admin-resource-readonly';
import { Badge } from '@/components/ui/primitives';
import { getAdminResource } from '@/config/admin-resources';
import { getResourceDoc } from '@/services/admin/crud.service';
import { requirePermissionPage } from '@/lib/auth/session';
import { lockedReferenceFields } from '@/lib/admin/reference-access';
import { can } from '@/lib/auth/rbac';
import { importedCollegeAttribution, canonicalHistoricalRanking } from '@/lib/admin/historical-nirf-integrity';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PredictorReadinessSection } from '@/components/admin/predictor-readiness-panel';
import { PublicationPreflightPanel } from '@/components/admin/publication-preflight-panel';
import { supportsPublicationReview } from '@/lib/admin/publication-preflight';
import { publicationPublicRoute, reviewPublication } from '@/services/admin/publication-preflight.service';
import { formatDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ resource: string; id: string }>;
}): Promise<Metadata> {
    const { resource } = await params;
    const config = getAdminResource(resource);
    return { title: config?.labelSingular ?? 'Record' };
}

export default async function AdminResourceEditPage({
    params,
}: {
    params: Promise<{ resource: string; id: string }>;
}) {
    const { resource: resourceKey, id } = await params;
    const resource = getAdminResource(resourceKey);
    if (!resource) notFound();

    const actor = await requirePermissionPage(resource.permissions.read);
    const doc = await getResourceDoc(resource, id);
    if (!doc) notFound();

    const title = String(doc[resource.titleField] ?? id);
    const publicUrl = publicationPublicRoute(resource, doc);
    const closedAccount = resource.model === 'User' && doc.closedAccount === true;
    const editable = !closedAccount && can(actor, resource.permissions.update);
    const dedicatedReview = resource.model === 'Review';
    const historicalCollege = resource.model === 'College' && importedCollegeAttribution(doc);
    const historicalRanking = resource.model === 'Ranking' && Boolean(canonicalHistoricalRanking(doc));

    return (
        <>
            <AdminPageHeader
                title={title}
                description={`${resource.labelSingular} • last updated ${formatDate(doc.updatedAt as string, {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                })}`}
                icon={resource.icon}
                breadcrumbs={[{ label: resource.label, href: `/admin/${resource.key}` }, { label: title }]}
                actions={
                    <>
                        {dedicatedReview && doc.moderationStatus ? <Badge tone="navy" size="lg">{String(doc.moderationStatus).replace(/_/g, ' ')}</Badge> : null}
                        {doc.status ? <Badge tone="navy" size="lg">{String(doc.status).replace(/_/g, ' ')}</Badge> : null}
                        {closedAccount ? <Badge tone="red" size="lg">Self-closed</Badge> : doc.isDeleted ? <Badge tone="red" size="lg">Archived</Badge> : null}
                    </>
                }
            />

            {historicalCollege || historicalRanking ? <section className="mb-4 rounded-panel border border-line bg-white p-4 text-sm text-ink">
                <h2 className="font-extrabold text-navy-800">Reviewed historical NIRF attribution</h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">Imported identity and historical ranking values are protected against unreviewed rewriting or removal. Source-linked ranking evidence remains reviewable; a separate reporting year or category can have its own verified record. Correct a conflicting canonical row only to its reviewed source values. Public static pages reflect the next successful deployment, not an instant edit.</p>
                <div className="mt-2 flex flex-wrap gap-3 text-xs font-bold text-navy-700">
                    {can(actor,'college.read')?<Link href="/admin/rankings" className="underline">Source-linked ranking records</Link>:null}
                    {can(actor,'college.read')&&can(actor,'college.update')&&can(actor,'ranking.manage')?<Link href="/admin/catalogue-quality/coverage" className="underline">Review exact manifest coverage</Link>:null}
                </div>
            </section> : null}
            {resource.key === 'predictors' && can(actor, 'cutoff.import') ? <Suspense fallback={<AdminContentLoading label="Checking predictor data readiness" height="h-20" />}>
                <PredictorReadinessSection actor={actor} id={id} />
            </Suspense> : null}
            {supportsPublicationReview(resource.key) ? <PublicationPreflightPanel report={reviewPublication(resource, actor, doc)} editable={editable} /> : null}
            {dedicatedReview ? <>
                <AdminResourceReadonly resource={{ ...resource, fields: resource.fields.filter(field => field.group !== 'Moderation') }} doc={doc} notice="Submitted review content, author choices and ratings are read-only. Use the moderation decision below." hideFooter />
                {editable ? <ReviewModerationPanel id={id} status={typeof doc.moderationStatus === 'string' ? doc.moderationStatus : undefined}
                    note={typeof doc.moderationNote === 'string' ? doc.moderationNote : undefined} featured={doc.isFeatured === true} /> : null}
            </> : editable ? <Suspense fallback={<AdminContentLoading label="Loading form choices" />}><ResourceFormLoader
                actor={actor}
                resource={resource}
                mode="edit"
                docId={id}
                initialValues={doc}
                publicUrl={publicUrl}
                canDelete={!historicalRanking && resource.model !== 'CounsellingBooking' && can(actor, resource.permissions.delete)}
            /></Suspense> : <AdminResourceReadonly resource={resource} doc={doc} publicUrl={publicUrl} lockedReferenceFields={lockedReferenceFields(actor, resource)} notice={closedAccount ? 'Closed by the account owner. This historical reference cannot be restored or reassigned.' : undefined} />}
        </>
    );
}
