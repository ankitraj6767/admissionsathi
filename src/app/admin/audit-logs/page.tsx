import { IntentLink as Link } from '@/components/ui/intent-link';
import type { Metadata } from 'next';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { Pagination } from '@/components/shared/pagination';
import { Badge, EmptyState } from '@/components/ui/primitives';
import { getAuditLogScreenData } from '@/services/audit.service';
import { requirePermissionPage } from '@/lib/auth/session';
import { formatDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Audit logs' };

export default async function AdminAuditLogsPage({
    searchParams,
}: {
    searchParams: Promise<{ q?: string; entity?: string; outcome?: string; page?: string }>;
}) {
    const actor = await requirePermissionPage('audit.view');
    const params = await searchParams;

    const { result, entities } = await getAuditLogScreenData(params, actor);

    return (
        <>
            <AdminPageHeader
                title="Audit logs"
                description="Recorded administrative events and permission-scoped change summaries. No private contact details, raw historical payloads or credentials are shown."
                icon="Eye"
                breadcrumbs={[{ label: 'Audit logs' }]}
                actions={<Link href="/admin/audit-logs/editorial" className="inline-flex min-h-10 items-center rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700 hover:border-navy-300">Editorial change review</Link>}
            />

            <form className="mb-3 flex flex-wrap gap-2 rounded-panel border border-line bg-white p-3 shadow-card">
                <label className="sr-only" htmlFor="audit-q">
                    Search audit logs
                </label>
                <input
                    id="audit-q"
                    name="q"
                    defaultValue={params.q}
                    placeholder="Search action or entity…"
                    className="h-9 min-w-[220px] flex-1 rounded-[9px] border border-line bg-page px-3 text-[12.5px] outline-none focus:border-navy-300"
                />
                <select
                    name="entity"
                    defaultValue={params.entity ?? ''}
                    aria-label="Filter by entity"
                    className="h-9 rounded-[9px] border border-line bg-white px-2.5 text-[12.5px]"
                >
                    <option value="">All entities</option>
                    {entities.map((entity) => (
                        <option key={entity} value={entity}>
                            {entity}
                        </option>
                    ))}
                </select>
                <select
                    name="outcome"
                    defaultValue={params.outcome ?? ''}
                    aria-label="Filter by outcome"
                    className="h-9 rounded-[9px] border border-line bg-white px-2.5 text-[12.5px]"
                >
                    <option value="">All outcomes</option>
                    <option value="success">Success</option>
                    <option value="failure">Failure</option>
                    <option value="denied">Denied</option>
                </select>
                <button
                    type="submit"
                    className="inline-flex h-9 items-center rounded-[9px] bg-navy px-4 text-[12.5px] font-bold text-white"
                >
                    Filter
                </button>
            </form>

            <p className="mb-3 text-xs text-ink-soft">Search uses known event action and entity names only, not actor or student names. Unknown historical entity families are not displayed. Logging remains a recorded history, not proof of every external/admin mutation.</p>
            <div className="rounded-panel border border-line bg-white shadow-card">
                {result.items.length === 0 ? (
                    <div className="p-4">
                        <EmptyState icon="Eye" title="No audit entries match this filter" />
                    </div>
                ) : (
                    <ul className="divide-y divide-line">
                        {result.items.map((log) => (
                            <li key={String(log._id)} className="p-3">
                                <div className="flex flex-wrap items-center gap-2">
                                    <Badge
                                        tone={log.outcome === 'success' ? 'green' : log.outcome === 'denied' ? 'amber' : 'red'}
                                    >
                                        {log.outcome}
                                    </Badge>
                                    <span className="font-mono text-[11.5px] font-bold text-navy-700">{log.action}</span>
                                    <span className="text-[12px] text-ink">{log.entity}</span>
                                    {log.entityHref ? <Link href={log.entityHref} className="max-w-full truncate text-xs font-semibold text-navy-700 underline">Open permitted record</Link> : null}
                                    <span className="ml-auto text-[11px] text-ink-soft">
                                        {log.createdAt ? formatDate(log.createdAt, {
                                            day: '2-digit',
                                            month: 'short',
                                            hour: '2-digit',
                                            minute: '2-digit',
                                        }) : 'Time not recorded'}
                                    </span>
                                </div>

                                {log.detailsRestricted ? <p className="mt-1 text-xs text-ink-soft">Record details restricted by entity read permission.</p> : <p className="mt-1 break-all text-xs text-ink-soft">
                                    {log.actorRoles.length ? 'Actor roles: ' + log.actorRoles.join(', ') : 'Actor identity not shown'}
                                    {log.actorId ? ' · Actor ID: ' + log.actorId : ''}
                                    {log.entityId ? ' · Record ID: ' + log.entityId : ''}
                                    {log.requestId ? ' · Request: ' + log.requestId : ''}
                                </p>}
                                {log.previousValues || log.newValues ? (
                                    <details className="mt-1.5">
                                        <summary className="cursor-pointer text-[11px] font-semibold text-ink-soft">
                                            View selected change fields
                                        </summary>
                                        <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                                            {log.previousValues ? (
                                                <pre className="overflow-x-auto rounded-[8px] bg-red-50 p-2 text-[10.5px] text-ink">
                                                    {JSON.stringify(log.previousValues, null, 2)}
                                                </pre>
                                            ) : null}
                                            {log.newValues ? (
                                                <pre className="overflow-x-auto rounded-[8px] bg-green-50 p-2 text-[10.5px] text-ink">
                                                    {JSON.stringify(log.newValues, null, 2)}
                                                </pre>
                                            ) : null}
                                        </div>
                                        <p className="mt-1 text-[10px] text-ink-soft">Selected structured fields only. Other historical values are not displayed.</p>
                                    </details>
                                ) : null}
                            </li>
                        ))}
                    </ul>
                )}

                <div className="border-t border-line p-3">
                    <Pagination
                        basePath="/admin/audit-logs"
                        params={params as Record<string, string | undefined>}
                        page={result.page}
                        totalPages={result.totalPages}
                        total={result.total}
                        pageSize={result.pageSize}
                    />
                </div>
            </div>
        </>
    );
}
