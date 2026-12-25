'use client';

import { useId, useState } from 'react';
import { ChevronDown, ChevronLeft } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { BrandLogo } from '@/components/layout/brand-logo';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { activeAdminHref } from '@/lib/admin/navigation';
import type { AdminNavGroup } from '@/config/admin-nav';
import type { BrandingConfig } from '@/lib/branding';

export type AdminNavBadges = { newLeads: number; pendingReviews: number; draftContent: number };

export function AdminNavigation({ groups, pathname, compact = false, branding, badges, onNavigate, onToggleCompact }: {
    groups: AdminNavGroup[];
    pathname: string;
    compact?: boolean;
    branding: BrandingConfig;
    badges: AdminNavBadges;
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
                    : <BrandLogo variant="dark" showTagline={false} href="/admin" branding={branding} />}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-2 py-3">
                {groups.map((group, index) => {
                    const activeGroup = group.items.some((item) => item.href === activeHref);
                    const expanded = compact || !closedGroups[group.label] || (activeGroup && closedGroups[group.label] !== pathname);
                    const id = baseId + '-' + index;
                    return <section key={group.label} className="mb-2">
                        {!compact ? <button type="button" aria-expanded={expanded} aria-controls={id}
                            onClick={() => setClosedGroups((previous) => ({ ...previous, [group.label]: expanded ? pathname : undefined }))}
                            className="flex min-h-8 w-full items-center justify-between rounded-lg px-2 text-left text-[10px] font-bold uppercase tracking-wider text-white/65 hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-orange">
                            {group.label}<ChevronDown className={cn('h-3.5 w-3.5 transition-transform', !expanded && '-rotate-90')} aria-hidden />
                        </button> : null}
                        <ul id={id} hidden={!expanded} className="space-y-0.5">
                            {group.items.map((item) => {
                                const active = activeHref === item.href;
                                const badge = item.badgeKey ? badges[item.badgeKey] : 0;
                                const badgeName = item.badgeKey === 'newLeads' ? 'new leads' : item.badgeKey === 'pendingReviews' ? 'pending reviews' : 'draft articles';
                                const badgeLabel = badge > 0 ? ', ' + badge.toLocaleString('en-IN') + ' ' + badgeName : '';
                                return <li key={item.href}>
                                    <Link href={item.href} onClick={onNavigate} aria-current={active ? (pathname === item.href ? 'page' : 'location') : undefined}
                                        aria-label={compact || badge > 0 ? item.label + badgeLabel : undefined} title={compact ? item.label + badgeLabel : undefined}
                                        className={cn('flex min-h-10 items-center gap-2.5 rounded-xl px-2.5 text-[12.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-orange',
                                            active ? 'bg-white/15 text-white ring-1 ring-white/15' : 'text-white/75 hover:bg-white/10 hover:text-white', compact && 'justify-center px-0')}>
                                        <Icon name={item.icon} className="h-4 w-4 shrink-0" />
                                        {!compact ? <span className="flex-1 truncate">{item.label}</span> : null}
                                        {!compact && badge > 0 ? <span className="rounded-pill bg-orange px-1.5 py-0.5 text-[10px] font-extrabold text-white">{badge.toLocaleString('en-IN')}</span> : null}
                                    </Link>
                                </li>;
                            })}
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
