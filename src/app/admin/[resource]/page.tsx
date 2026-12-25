import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { DataTable } from '@/components/admin/data-table';
import { Badge } from '@/components/ui/primitives';
import { getAdminResource } from '@/config/admin-resources';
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

    const [result, statusCounts] = await Promise.all([
        listResourceDocs(resource, {
            ...filters,
            pageSize: 20,
        }),
        !filters.q && statusOptions.length ? countByStatus(resource).catch(() => ({})) : Promise.resolve({} as Record<string, number>),
    ]);

    const dedicatedReview = resource.model === 'Review';
    const canCreate = !dedicatedReview && can(actor, resource.permissions.create);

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

            {Object.keys(statusCounts).length > 0 ? (
                <div className="mb-3 flex flex-wrap gap-1.5">
                    <Link href={`/admin/${resource.key}`}>
                        <Badge tone={!filters.status ? 'solidNavy' : 'neutral'} size="lg">
                            All records
                        </Badge>
                    </Link>
                    {Object.entries(statusCounts).map(([status, count]) => (
                        <Link key={status} href={`/admin/${resource.key}?status=${status}`}>
                            <Badge tone={filters.status === status ? 'solidNavy' : 'neutral'} size="lg">
                                {status.replace(/_/g, ' ')} {count}
                            </Badge>
                        </Link>
                    ))}
                </div>
            ) : null}

            <DataTable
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
                canUpdate={!dedicatedReview && can(actor, resource.permissions.update)}
                canDelete={!dedicatedReview && resource.model !== 'CounsellingBooking' && can(actor, resource.permissions.delete)}
            />
        </>
    );
}
