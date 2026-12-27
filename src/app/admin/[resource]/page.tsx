import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminContentLoading } from '@/components/admin/admin-content-loading';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { DataTable } from '@/components/admin/data-table';
import { Badge } from '@/components/ui/primitives';
import { getAdminResource, type AdminResource } from '@/config/admin-resources';
import { countByStatus, listResourceDocs } from '@/services/admin/crud.service';
import { requirePermissionPage } from '@/lib/auth/session';
import { can } from '@/lib/auth/rbac';
import { adminBulkOptions, adminStatusField, normalizeAdminListQuery } from '@/lib/admin/list-controls';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ resource: string }>;
}): Promise<Metadata> {
    const { resource } = await params;
    const config = getAdminResource(resource);
    return { title: config?.label ?? 'Admin' };
}

export default async function AdminResourceListPage({
    params,
    searchParams,
}: {
    params: Promise<{ resource: string }>;
    searchParams: Promise<Record<string, string | undefined>>;
}) {
    const [{ resource: resourceKey }, query] = await Promise.all([params, searchParams]);
    const resource = getAdminResource(resourceKey);
    if (!resource) notFound();

    const actor = await requirePermissionPage(resource.permissions.read);
    const filters = normalizeAdminListQuery(resource, query);
    const statusOptions = adminStatusField(resource)?.options ?? [];

    const dedicatedReview = resource.model === 'Review';
    const canCreate = !dedicatedReview && can(actor, resource.permissions.create);
    const canUpdate = !dedicatedReview && can(actor, resource.permissions.update);
    const canDelete = !dedicatedReview && resource.model !== 'CounsellingBooking' && can(actor, resource.permissions.delete);
    const queryKey = JSON.stringify([resource.key, filters]);

    return (
        <>
            <AdminPageHeader
                title={resource.label}
                description={resource.description}
                icon={resource.icon}
                breadcrumbs={[{ label: resource.label }]}
                actions={
                    <>
                    {dedicatedReview ? <span className="text-sm font-semibold text-ink-soft">Open a submitted review to moderate</span> : null}
                    {resource.key === 'predictors' && can(actor, 'cutoff.import') ? <Link href="/admin/cutoff-datasets" className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700">Manage cutoff datasets</Link> : null}
                    {resource.key === 'courses' && can(actor, 'course.manage') ? <Link href="/admin/courses/source-readiness" className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700">Course source readiness</Link> : null}
                    {resource.key === 'counselling' ? <Link href="/admin/follow-ups?family=bookings" className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700">Booking work queue</Link> : null}
                    {canCreate ? (
                        <Link
                            href={`/admin/${resource.key}/new`}
                            className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-orange px-4 text-[13px] font-bold text-white hover:bg-orange-600"
                        >
                            New {resource.labelSingular.toLowerCase()}
                        </Link>
                    ) : null}
                    </>
                }
            />

            {/* The heading and authorized create action can stream immediately.
                Status counts are optional ambient data, not a gate for record visibility. */}
            {!filters.q && statusOptions.length ? <Suspense key={resource.key + ':' + (filters.status ?? '')}
                fallback={<AdminContentLoading label="Loading status counts" height="h-8" />}>
                <ResourceStatusChips resource={resource} status={filters.status} />
            </Suspense> : null}
            <Suspense key={queryKey} fallback={<AdminContentLoading label="Loading records" />}>
                <ResourceRecords resource={resource} filters={filters} statusOptions={statusOptions} canUpdate={canUpdate} canDelete={canDelete} />
            </Suspense>
        </>
    );
}

async function ResourceStatusChips({ resource, status }: { resource: AdminResource; status?: string }) {
    const statusCounts = await countByStatus(resource).catch(() => ({} as Record<string, number>));
    if (!Object.keys(statusCounts).length) return null;
    return <div className="mb-3 flex flex-wrap gap-1.5">
        <Link href={`/admin/${resource.key}`}>
            <Badge tone={!status ? 'solidNavy' : 'neutral'} size="lg">All records</Badge>
        </Link>
        {Object.entries(statusCounts).map(([value, count]) => (
            <Link key={value} href={`/admin/${resource.key}?status=${value}`}>
                <Badge tone={status === value ? 'solidNavy' : 'neutral'} size="lg">
                    {value.replace(/_/g, ' ')} {count}
                </Badge>
            </Link>
        ))}
    </div>;
}

async function ResourceRecords({ resource, filters, statusOptions, canUpdate, canDelete }: {
    resource: AdminResource;
    filters: ReturnType<typeof normalizeAdminListQuery>;
    statusOptions: string[];
    canUpdate: boolean;
    canDelete: boolean;
}) {
    const result = await listResourceDocs(resource, { ...filters, pageSize: 20 });
    return <DataTable
        key={JSON.stringify([resource.key, filters, result.page])}
        resourceKey={resource.key}
        titleField={resource.titleField}
        filters={filters}
        softDelete={resource.softDelete}
        bulkStatusOptions={adminBulkOptions(resource)}
        columns={resource.columns}
        rows={result.items}
        page={result.page}
        totalPages={result.totalPages}
        total={result.total}
        pageSize={result.pageSize}
        statusOptions={statusOptions}
        canUpdate={canUpdate}
        canDelete={canDelete}
    />;
}
