'use client';

import { IntentLink as Link } from '@/components/ui/intent-link';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import type { NavNode } from '@/types/navigation';
import { isCurrentNavPage, navigationHref } from './navigation-presentation';

/** A native recursive list preserves nested CMS destinations and ordinary Tab navigation. */
export function NavBranch({ items, pathname, onNavigate, mode = 'desktop' }: {
    items: NavNode[];
    pathname: string;
    onNavigate: (event: React.MouseEvent<HTMLAnchorElement>) => void;
    mode?: 'desktop' | 'mobile';
}) {
    return (
        <ul className="min-w-0 space-y-0.5">
            {items.map((node) => {
                const href = navigationHref(node);
                const current = isCurrentNavPage(node, pathname);
                const content = <>
                    {node.icon ? <Icon name={node.icon} className="mt-0.5 h-4 w-4 shrink-0 text-navy-600" /> : null}
                    <span className="min-w-0 flex-1">
                        <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                            <span className="min-w-0 break-words [overflow-wrap:anywhere] text-sm font-semibold leading-snug">{node.label}</span>
                            {node.isNew || node.badge ? <span className="max-w-full break-words rounded-pill bg-orange-50 px-1.5 py-0.5 text-[10px] font-bold text-orange-700">{node.badge || 'New'}</span> : null}
                        </span>
                        {node.description ? <span className="mt-1 block break-words text-xs leading-snug text-ink-soft">{node.description}</span> : null}
                    </span>
                </>;
                return (
                    <li key={node.id} className="min-w-0">
                        {href ? <Link href={href} target={node.openInNewTab ? '_blank' : undefined}
                            rel={node.openInNewTab ? 'noopener noreferrer' : undefined} aria-current={current ? 'page' : undefined}
                            data-nav-link onClick={onNavigate}
                            className={cn('flex min-h-11 min-w-0 items-start gap-2.5 rounded-xl px-3 py-2.5 text-ink hover:bg-navy-50 hover:text-navy-700 focus-visible:outline-2 focus-visible:outline-navy-600',
                                current ? 'bg-navy-50 text-navy-800 ring-1 ring-navy-100' : '', node.isFeatured && 'text-navy-700')}>
                            {content}
                        </Link> : <span className="flex min-w-0 items-start gap-2.5 px-3 py-2 text-xs font-bold text-ink-soft">{content}</span>}
                        {node.children.length > 0 && (
                            <div className={cn('ml-3 min-w-0 border-l border-line pl-2', mode === 'mobile' ? 'mb-1' : '')}>
                                <NavBranch items={node.children} pathname={pathname} onNavigate={onNavigate} mode={mode} />
                            </div>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}
