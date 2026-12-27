import type { Metadata } from 'next';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { MediaLibrary } from '@/components/admin/media-library';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { requirePermissionPage } from '@/lib/auth/session';
import { can } from '@/lib/auth/rbac';
import { getAdminMediaPage } from '@/services/admin/media-library.service';
import {
    ADMIN_MEDIA_ROUTE, ADMIN_MEDIA_KINDS, ADMIN_MEDIA_MAX_PAGE, ADMIN_MEDIA_PAGE_SIZE, parseAdminMediaQuery, adminMediaHref,
} from '@/lib/admin/media-library-query';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Media library' };
const action = 'inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-500';

export default async function AdminMediaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const actor = await requirePermissionPage('media.read');
    const query = parseAdminMediaQuery(await searchParams);
    const report = await getAdminMediaPage(actor, query);
    const filtered = Boolean(query.q || query.kind || query.folder);
    const lastPage = Math.min(ADMIN_MEDIA_MAX_PAGE, report?.totalPages ?? 1);

    return (
        <>
            <AdminPageHeader
                title="Media library"
                description="Upload images and documents, organise them into folders, add alt text and tags. Public uploads can be archived without breaking existing links. Never upload confidential records."
                icon="Palette"
                breadcrumbs={[{ label: 'Media library' }]}
            />
            <form method="get" action={ADMIN_MEDIA_ROUTE} className="mb-4 grid gap-3 rounded-panel border border-line bg-white p-4 shadow-card sm:grid-cols-2 xl:grid-cols-4 xl:items-end">
                <label className="min-w-0 text-sm font-semibold text-ink">Search library
                    <input type="search" name="q" maxLength={80} defaultValue={query.q} placeholder="Name, alt text or tag" className="mt-1 block h-11 w-full rounded-xl border border-line px-3 text-sm outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-100" />
                </label>
                <label className="min-w-0 text-sm font-semibold text-ink">Media type
                    <select name="kind" defaultValue={query.kind} className="mt-1 block h-11 w-full rounded-xl border border-line px-3 text-sm outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-100">
                        <option value="">All types</option>{ADMIN_MEDIA_KINDS.map(kind => <option key={kind} value={kind}>{kind[0].toUpperCase()+kind.slice(1)}</option>)}
                    </select>
                </label>
                <label className="min-w-0 text-sm font-semibold text-ink">Exact folder path
                    <input name="folder" maxLength={120} defaultValue={query.folder} placeholder="All folders or /college/logos" className="mt-1 block h-11 w-full rounded-xl border border-line px-3 text-sm outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-100" />
                </label>
                <div className="flex flex-wrap gap-2"><button type="submit" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Apply filters</button><Link href={ADMIN_MEDIA_ROUTE} className={action}>Reset</Link></div>
            </form>
            <MediaLibrary assets={report?.rows ?? []} canManage={can(actor, 'media.manage')} total={report?.total ?? null}
                page={query.page} pageSize={report?.pageSize ?? ADMIN_MEDIA_PAGE_SIZE} filtered={filtered} />
            {report && (report.totalPages > 1 || query.page > 1) ? <nav aria-label="Media library pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3">
                {query.page > 1 ? <Link href={adminMediaHref(query, Math.min(query.page-1,lastPage))} className={action}>Previous page</Link> : <span />}
                <span className="text-sm text-ink-soft">Page {query.page.toLocaleString('en-IN')} of {report.totalPages.toLocaleString('en-IN')}</span>
                {query.page < lastPage ? <Link href={adminMediaHref(query,query.page+1)} className={action}>Next page</Link>
                    : query.page > lastPage ? <Link href={adminMediaHref(query,lastPage)} className={action}>Last available page</Link> : <span />}
                {query.page > 1 ? <Link href={adminMediaHref(query,1)} className={action}>Newest page</Link> : null}
                {report.totalPages > ADMIN_MEDIA_MAX_PAGE && query.page >= ADMIN_MEDIA_MAX_PAGE ? <p className="text-xs text-ink-soft">Use a narrower filter to view more assets within the page limit.</p> : null}
            </nav> : null}
        </>
    );
}
