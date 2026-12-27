'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

function focusables(node: HTMLElement) {
    const measure = node.getClientRects().length > 0;
    return Array.from(node.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )).filter(element => element.tabIndex >= 0 && !element.closest('[hidden], [inert], [aria-hidden="true"]')
        && (!measure || element.getClientRects().length > 0) && getComputedStyle(element).visibility !== 'hidden');
}

/** AdminDialog is inline rather than portalled. Isolate sibling branches up
 * the ancestor chain without ever making the dialog's own ancestor inert. */
function backgroundBranches(panel: HTMLElement) {
    const branches: HTMLElement[] = [];
    for (let branch: HTMLElement | null = panel.parentElement; branch && branch !== document.body; branch = branch.parentElement) {
        for (const sibling of Array.from(branch.parentElement?.children ?? [])) {
            if (sibling instanceof HTMLElement && sibling !== branch && !['SCRIPT', 'STYLE', 'LINK'].includes(sibling.tagName)) branches.push(sibling);
        }
    }
    return branches;
}

/** Modal navigation surface: one focus scope, Escape, focus restore and scroll lock. */
export function AdminDialog({ title, id, onClose, drawer, children }: {
    title: string;
    id: string;
    onClose: () => void;
    drawer?: boolean;
    children: React.ReactNode;
}) {
    const panelRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const panel = panelRef.current;
        if (!panel) return;
        const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        (panel.querySelector<HTMLElement>('[data-admin-focus]') ?? focusables(panel)[0] ?? panel).focus();
        const prior = backgroundBranches(panel).map(element => ({
            element, inert: element.getAttribute('inert'), aria: element.getAttribute('aria-hidden'),
        }));
        for (const { element } of prior) {
            element.setAttribute('inert', '');
            element.setAttribute('aria-hidden', 'true');
        }

        const onFocus = (event: FocusEvent) => {
            if (event.target instanceof Node && !panel.contains(event.target)) (focusables(panel)[0] ?? panel).focus();
        };
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                onClose();
                return;
            }
            if (event.key !== 'Tab') return;
            const items = focusables(panel);
            const first = items[0], last = items.at(-1);
            if (!first || !last) { event.preventDefault(); panel.focus(); return; }
            if (event.shiftKey && (document.activeElement === first || document.activeElement === panel || !panel.contains(document.activeElement))) {
                event.preventDefault(); last.focus();
            } else if (!event.shiftKey && (document.activeElement === last || !panel.contains(document.activeElement))) {
                event.preventDefault(); first.focus();
            }
        };
        document.addEventListener('keydown', onKey);
        document.addEventListener('focusin', onFocus);
        return () => {
            document.body.style.overflow = overflow;
            document.removeEventListener('keydown', onKey);
            document.removeEventListener('focusin', onFocus);
            for (const { element, inert, aria } of prior) {
                if (inert === null) element.removeAttribute('inert'); else element.setAttribute('inert', inert);
                if (aria === null) element.removeAttribute('aria-hidden'); else element.setAttribute('aria-hidden', aria);
            }
            if (previous?.isConnected) previous.focus();
        };
    }, [onClose]);

    return (
        <div className={cn('fixed inset-0 z-[70] bg-navy-900/60 backdrop-blur-[2px]', drawer ? 'lg:hidden' : 'flex items-start justify-center overflow-y-auto p-3 sm:pt-[12vh]')}>
            <div aria-hidden="true" className="absolute inset-0" onClick={onClose} />
            <div
                ref={panelRef}
                role="dialog"
                data-admin-dialog
                aria-modal="true"
                aria-labelledby={id + '-title'}
                tabIndex={-1}
                className={cn('relative flex min-w-0 flex-col overflow-hidden shadow-raised outline-none', drawer
                    ? 'h-dvh w-[min(88vw,300px)] bg-navy-800 text-white'
                    : 'mt-2 max-h-[85dvh] w-full max-w-lg rounded-2xl border border-line bg-white')}
            >
                <div className={cn('flex items-center justify-between gap-2 border-b p-3', drawer ? 'border-white/15' : 'border-line')}>
                    <h2 id={id + '-title'} className={cn('text-sm font-extrabold', drawer ? 'text-white' : 'text-ink')}>{title}</h2>
                    <button type="button" onClick={onClose} data-admin-focus={drawer ? true : undefined}
                        aria-label={'Close ' + title} className={cn('inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl lg:h-10 lg:w-10 focus-visible:outline-2 focus-visible:outline-orange', drawer ? 'hover:bg-white/10' : 'border border-line hover:bg-page')}>
                        <X className="h-5 w-5" aria-hidden />
                    </button>
                </div>
                {children}
            </div>
        </div>
    );
}
