import { IntentLink as Link } from '@/components/ui/intent-link';
import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { DashboardReadUnavailable } from '@/components/dashboard/dashboard-read-unavailable';
import { readDashboardSection } from '@/lib/dashboard-read-health';
import { DashboardEmpty, DashboardIntro } from '@/components/dashboard/dashboard-ui';
import { SavedItemRemoveButton } from '@/components/dashboard/saved-item-remove';
import { requireAuthPage } from '@/lib/auth/session';
import { listSavedItemsPage } from '@/services/saved.service';
import { formatDate } from '@/lib/utils';
import { savedPage, savedPageHref, SAVED_MAX_PAGE, SAVED_PAGE_SIZE } from '@/lib/saved-pagination';
import { dashboardInternalLink, savedTypeMeta } from '@/lib/dashboard-presentation';

const pageLink = 'inline-flex min-h-11 items-center justify-center rounded-xl border border-line px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600';

export default async function SavedItemsPage({ searchParams }: { searchParams?: Promise<{ page?: string | string[] }> } = {}) {
    const actor = await requireAuthPage();
    const page = savedPage((await searchParams)?.page);
    const result = await readDashboardSection(() => listSavedItemsPage(actor.id, page));
    const groups = Object.entries(result?.grouped ?? {}).filter(([, items]) => items.length > 0);
    const shown = groups.reduce((total, [, items]) => total + items.length, 0);
    const unconfirmed = groups.some(([, items]) => items.some(item => item.availability === 'unconfirmed'));

    return (
        <div className="min-w-0 space-y-4">
            <DashboardIntro title="Your saved items" description={result === null ? "Saved items could not be loaded. No account count can be confirmed right now." : `${shown} ${shown === 1 ? 'item' : 'items'} shown on page ${page}, up to ${SAVED_PAGE_SIZE} at a time, selected newest-first and grouped by type. This is a page count, not your account total. Pages may shift as saved items change.`} actions={[{ label: 'Application readiness', href: '/dashboard/application-readiness' }, { label: 'Manage comparison shares', href: '/dashboard/comparison-shares' }, { label: 'Browse colleges', href: '/colleges' }, { label: 'Find matches', href: '/college-match' }, { label: 'Open admission planner', href: '/admission-planner' }]} />
            <p className="rounded-xl border border-line bg-navy-50/35 p-3 text-xs">A college with private programme progress cannot be removed until you remove that progress in <Link href="/dashboard/application-readiness" className="font-bold underline">Application readiness</Link>. Removing a saved college also removes its structured evidence review requests.</p>
            {unconfirmed ? <DashboardReadUnavailable title="Could not verify saved catalogue links" description="Your saved labels are available, but current public links could not be confirmed. Retry loading to verify them again." /> : null}
            {result === null ? <DashboardReadUnavailable title="Could not load your saved items" /> : groups.length === 0 ? (
                <DashboardEmpty icon="Bookmark" title={page === 1 ? "You have not saved anything yet" : "No saved items on this page"} description={page === 1 ? "Use Save on a college profile to build a shortlist linked to your account. Your personal planner and choice worksheet are separate, browser-based tools." : "Saved entries may have changed. Return to the first page or go back one page."} actions={page === 1 ? [{ label: 'Explore colleges', href: '/colleges' }, { label: 'Compare priorities', href: '/college-decision' }] : [{ label: 'First page', href: savedPageHref(1) }]} />
            ) : groups.map(([type, items]) => {
                const meta = savedTypeMeta(type);
                return (
                    <SectionCard key={type} title={meta.plural} icon={meta.icon} description={`${items.length} ${items.length === 1 ? 'item' : 'items'} on this page`}>
                        <ul className="space-y-2">
                            {items.map((item) => {
                                const href = dashboardInternalLink(item.href);
                                return (
                                    <li key={item.id} className="flex min-w-0 flex-wrap items-start justify-between gap-3 rounded-2xl border border-line bg-white p-3 sm:items-center">
                                        <div className="min-w-0 flex-1">
                                            {href ? <Link href={href} className="block break-words text-sm font-bold leading-snug text-navy-900 hover:text-navy-600 hover:underline">{item.entityName}</Link> : <p className="break-words text-sm font-bold text-navy-900">{item.entityName}</p>}
                                            <p className="mt-1 text-xs text-ink-soft">Saved {formatDate(item.createdAt)}</p>
                                            {item.partiallyUnavailable ? <p className="mt-1 text-xs text-ink-soft">Some colleges in this saved comparison are no longer available.</p> : null}
                                            {!href ? <p className="mt-1 text-xs text-ink-soft">{item.availability === 'unconfirmed' ? 'Could not verify this saved link right now' : 'This saved item is no longer available in the public catalogue'}</p> : null}
                                        </div>
                                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                                            <Badge tone="neutral">{meta.label}</Badge>
                                            <SavedItemRemoveButton id={item.id} name={item.entityName} />
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    </SectionCard>
                );
            })}
            {result !== null && (groups.length > 0 || page > 1) ? (
                <nav aria-label="Saved item pages" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white p-3">
                    {page > 1 ? <Link href={savedPageHref(page - 1)} className={pageLink}>Previous page</Link> : <span className="text-xs text-ink-soft">First page</span>}
                    <span aria-current="page" className="text-sm font-semibold text-ink">Page {page}</span>
                    {result.hasNext && page < SAVED_MAX_PAGE ? <Link href={savedPageHref(page + 1)} className={pageLink}>Next page</Link> : <span className="text-xs text-ink-soft">{result.hasNext ? 'Page limit reached; more saved records may exist' : 'End of results'}</span>}
                    {page > 2 ? <Link href={savedPageHref(1)} className={pageLink}>First page</Link> : null}
                </nav>
            ) : null}
        </div>
    );
}
