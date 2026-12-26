'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Search, X } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import { SearchBox } from './search-box';
import { headerOverlayAlreadyOpen, useHeaderOverlayFocus } from '@/components/layout/header-overlay-focus';

/** Header search trigger + keyboard accessible dialog (⌘K / Ctrl-K). */
export function HeaderSearch() {
    const pathname = usePathname();
    return <HeaderSearchForLocation key={pathname} />;
}

function HeaderSearchForLocation() {
    const [open, setOpen] = useState(false);
    const [panel, setPanel] = useState<HTMLDivElement | null>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const restoreRef = useRef<HTMLElement | null>(null);
    const dialogId = useId();
    const close = useCallback(() => setOpen(false), []);
    const show = useCallback(() => {
        // Never stack header search over the mobile drawer, gallery or another modal.
        if (headerOverlayAlreadyOpen()) return;
        restoreRef.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body
            ? document.activeElement : triggerRef.current;
        setOpen(true);
    }, []);
    useHeaderOverlayFocus(panel, restoreRef, 'input[role="combobox"], input[type="search"]', close, triggerRef);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && !headerOverlayAlreadyOpen()) {
                event.preventDefault();
                show();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [show]);

    return (
        <>
            <button ref={triggerRef} type="button" onClick={show} aria-label="Search"
                aria-haspopup="dialog" aria-expanded={open} data-header-overlay-open={open} aria-controls={open ? dialogId : undefined}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-line bg-white text-ink-soft transition-colors hover:border-navy-200 hover:text-navy-700 focus-visible:outline-2 focus-visible:outline-navy-600">
                <Search className="h-4 w-4" aria-hidden />
            </button>

            {open && <Portal>
                <div data-header-overlay className="fixed inset-0 z-[80]">
                    <button type="button" aria-hidden="true" tabIndex={-1} onClick={close} className="absolute inset-0 bg-navy-900/45 backdrop-blur-[2px]" />
                    <div ref={setPanel} id={dialogId} role="dialog" aria-modal="true" aria-label="Site search" tabIndex={-1}
                        className="absolute left-1/2 top-[max(1rem,env(safe-area-inset-top),8dvh)] max-h-[calc(100dvh-max(1rem,8dvh,env(safe-area-inset-top))-max(1rem,env(safe-area-inset-bottom)))] w-[min(680px,calc(100vw-24px))] min-w-0 -translate-x-1/2 overflow-y-auto overscroll-contain rounded-panel border border-line bg-white p-3 shadow-pop outline-none sm:p-4">
                        <div className="mb-3 flex min-w-0 items-center justify-between gap-2">
                            <h2 className="min-w-0 break-words text-sm font-bold text-ink">Search Admission Sathi</h2>
                            <button type="button" onClick={close} aria-label="Close search" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-soft hover:bg-muted focus-visible:outline-2 focus-visible:outline-navy-600">
                                <X className="h-5 w-5" aria-hidden />
                            </button>
                        </div>
                        <SearchBox onNavigate={close} panelPlacement="inline" />
                        <p className="mt-3 text-xs text-ink-soft">Tip: press <kbd className="rounded border border-line bg-muted px-1">Esc</kbd> to close,{' '}
                            <kbd className="rounded border border-line bg-muted px-1">↑</kbd>{' '}
                            <kbd className="rounded border border-line bg-muted px-1">↓</kbd> to move,{' '}
                            <kbd className="rounded border border-line bg-muted px-1">Enter</kbd> to open.
                        </p>
                    </div>
                </div>
            </Portal>}
        </>
    );
}
