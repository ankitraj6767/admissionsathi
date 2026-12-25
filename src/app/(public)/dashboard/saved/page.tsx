import { IntentLink as Link } from '@/components/ui/intent-link';
import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { DashboardReadUnavailable } from '@/components/dashboard/dashboard-read-unavailable';
import { readDashboardSection } from '@/lib/dashboard-read-health';
import { DashboardEmpty, DashboardIntro } from '@/components/dashboard/dashboard-ui';
import { SavedItemRemoveButton } from '@/components/dashboard/saved-item-remove';
import { requireAuthPage } from '@/lib/auth/session';
import { listSavedItemsGrouped } from '@/services/saved.service';
import { formatDate } from '@/lib/utils';
import { dashboardInternalLink, savedTypeMeta } from '@/lib/dashboard-presentation';

export default async function SavedItemsPage() {
    const actor = await requireAuthPage();
    const grouped = await readDashboardSection(() => listSavedItemsGrouped(actor.id));
    const groups = Object.entries(grouped ?? {}).filter(([, items]) => items.length > 0);
    const shown = groups.reduce((total, [, items]) => total + items.length, 0);

    return (
        <div className="min-w-0 space-y-4">
            <DashboardIntro title="Your saved items" description={grouped === null ? "Saved items could not be loaded. No account count can be confirmed right now." : `${shown} recent ${shown === 1 ? 'item' : 'items'} shown, up to 100 from this account. Use your shortlist to research, compare and make a plan.`} actions={[{ label: 'Application readiness', href: '/dashboard/application-readiness' }, { label: 'Browse colleges', href: '/colleges' }, { label: 'Find matches', href: '/college-match' }, { label: 'Open admission planner', href: '/admission-planner' }]} />
            {grouped === null ? <DashboardReadUnavailable title="Could not load your saved items" /> : groups.length === 0 ? (
                <DashboardEmpty icon="Bookmark" title="You have not saved anything yet" description="Use Save on a college profile to build a shortlist linked to your account. Your personal planner and choice worksheet are separate, browser-based tools." actions={[{ label: 'Explore colleges', href: '/colleges' }, { label: 'Compare priorities', href: '/college-decision' }]} />
            ) : groups.map(([type, items]) => {
                const meta = savedTypeMeta(type);
                return (
                    <SectionCard key={type} title={meta.plural} icon={meta.icon} description={`${items.length} recent ${items.length === 1 ? 'item' : 'items'} shown`}>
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
        </div>
    );
}
