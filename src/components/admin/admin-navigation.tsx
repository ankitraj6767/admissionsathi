'use client';

import { memo, Suspense, use, useId, useState } from 'react';
import { ChevronDown, ChevronLeft } from 'lucide-react';
import { AdminRouteLink as Link } from './admin-route-link';
import { BrandLogo } from '@/components/layout/brand-logo';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { activeAdminHref } from '@/lib/admin/navigation';
import type { AdminNavGroup, AdminNavItem } from '@/config/admin-nav';
import type { BrandingConfig } from '@/lib/branding';

export type AdminNavBadges = { newLeads: number; pendingReviews: number; draftContent: number };
export type AdminDeferred<T> = T | Promise<T>;

function useResolved<T>(value: AdminDeferred<T>): T {
    if (value && typeof value === 'object' && 'then' in value && typeof value.then === 'function') return use(value as Promise<T>);
    return value as T;
}

function WorkspaceBrand({ branding }: { branding: AdminDeferred<BrandingConfig> }) {
    const resolved = useResolved(branding);
    return <BrandLogo variant="dark" showTagline={false} href={null} branding={resolved} />;
}

/** Suspend only the count, not its link or section. The link stays focused and
 * usable while ambient counters load. Numeric badge values enter this boundary
 * only after a server permission check. */
function NavigationBadge({ badges, badgeKey, compact, id }: {
    badges: AdminDeferred<AdminNavBadges | null>;
    badgeKey: NonNullable<AdminNavItem['badgeKey']>;
    compact: boolean;
    id: string;
}) {
    const badge = useResolved(badges)?.[badgeKey] ?? 0;
    if (!(badge > 0)) return null;
    const text = badge.toLocaleString('en-IN') + ' ' + (badgeKey === 'newLeads' ? 'new leads' : badgeKey === 'pendingReviews' ? 'pending reviews' : 'draft articles');
    if (compact) return <span className="sr-only" id={id}>{text}</span>;
    return <>
        <span className="rounded-pill bg-orange px-1.5 py-0.5 text-[10px] font-extrabold text-white" aria-hidden>{badge.toLocaleString('en-IN')}</span>
        <span className="sr-only">, {text}</span>
    </>;
}

/** Leave unrelated links mounted and stable as the active route changes.
 * Each AdminRouteLink still owns its own focus/intent and pending status. */
const NavigationRow = memo(function NavigationRow({ item, current, compact, badges, badgeId, onNavigate }: {
    item: AdminNavItem;
    current: 'page' | 'location' | undefined;
    compact: boolean;
    badges: AdminDeferred<AdminNavBadges | null>;
    badgeId: string;
    onNavigate?: () => void;
}) {
    return <li>
        <Link href={item.href} onClick={onNavigate} aria-current={current}
            aria-label={compact ? item.label : undefined} title={compact ? item.label : undefined} aria-describedby={compact && item.badgeKey ? badgeId : undefined}
            className={cn('flex min-h-11 items-center gap-2.5 rounded-xl lg:min-h-10 px-2.5 text-[12.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-orange',
                current ? 'bg-white/15 text-white shadow-[inset_3px_0_0_var(--color-orange)] ring-1 ring-white/15' : 'text-white/75 hover:bg-white/10 hover:text-white', compact && 'justify-center px-0')}>
            <Icon name={item.icon} className={cn("h-4 w-4 shrink-0", current && "text-orange-200")} />
            {!compact ? <span className="flex-1 truncate">{item.label}</span> : null}
            {item.badgeKey ? <Suspense fallback={null}>
                <NavigationBadge badges={badges} badgeKey={item.badgeKey} compact={compact} id={badgeId} />
            </Suspense> : null}
        </Link>
    </li>;
});

export function AdminNavigation({ groups, pathname, compact = false, branding, badges, onNavigate, onToggleCompact }: {
    groups: AdminNavGroup[];
    pathname: string;
    compact?: boolean;
    branding: AdminDeferred<BrandingConfig>;
    badges: AdminDeferred<AdminNavBadges | null>;
    onNavigate?: () => void;
    onToggleCompact?: () => void;
}) {
    const baseId = useId();
    const [closedGroups, setClosedGroups] = useState<Record<string, string | undefined>>({});
    const activeHref = activeAdminHref(pathname, groups);

    return (
        <nav aria-label="Admin workspace" className="flex min-h-0 flex-1 flex-col">
            <div className={cn('flex items-center gap-2 border-b border-white/10 px-3 py-3', compact && 'justify-center')}>
                {compact ? <Link href="/admin" aria-label="Admin home" onClick={onNavigate} className="text-white"><Icon name="Shield" className="h-6 w-6" /></Link>
                    : <Link href="/admin" aria-label="Admin home" aria-current={pathname === '/admin' ? 'page' : undefined} onClick={onNavigate}
                        className="inline-flex min-w-0 max-w-full items-center gap-1.5">
                        <Suspense fallback={<span className="flex min-h-12 items-center gap-2 text-sm font-bold text-white" aria-hidden><Icon name="Shield" className="h-6 w-6" />Admin workspace</span>}>
                            <WorkspaceBrand branding={branding} />
                        </Suspense>
                    </Link>}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-2.5 py-3">
                {groups.map((group, index) => {
                    const activeGroup = group.items.some((item) => item.href === activeHref);
                    const expanded = compact || !closedGroups[group.label] || (activeGroup && closedGroups[group.label] !== pathname);
                    const id = baseId + '-' + index;
                    return <section key={group.label} className="mb-3">
                        {!compact ? <button type="button" aria-expanded={expanded} aria-controls={id}
                            onClick={() => setClosedGroups((previous) => ({ ...previous, [group.label]: expanded ? pathname : undefined }))}
                            className="flex min-h-11 w-full items-center justify-between rounded-lg lg:min-h-8 px-2 text-left text-[10px] font-bold uppercase tracking-wider text-white/65 hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-orange">
                            {group.label}<ChevronDown className={cn('h-3.5 w-3.5 transition-transform', !expanded && '-rotate-90')} aria-hidden />
                        </button> : null}
                        <ul id={id} hidden={!expanded} className="space-y-0.5">
                            {group.items.map((item, itemIndex) => <NavigationRow key={item.href}
                                item={item}
                                current={activeHref === item.href ? (pathname === item.href ? 'page' : 'location') : undefined}
                                compact={compact}
                                badges={item.badgeKey ? badges : null}
                                badgeId={id + '-badge-' + itemIndex}
                                onNavigate={onNavigate} />)}
                        </ul>
                    </section>;
                })}
            </div>
            {onToggleCompact ? <div className="border-t border-white/10 p-2">
                <button type="button" onClick={onToggleCompact} aria-label={compact ? 'Expand admin sidebar' : 'Collapse admin sidebar'}
                    aria-expanded={!compact} className={cn('flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-[12px] font-semibold text-white/70 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-orange', compact && 'justify-center')}>
                    <ChevronLeft className={cn('h-4 w-4 transition-transform', compact && 'rotate-180')} aria-hidden />
                    {!compact ? 'Collapse sidebar' : null}
                </button>
            </div> : null}
        </nav>
    );
}
