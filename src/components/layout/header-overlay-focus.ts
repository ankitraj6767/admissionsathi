'use client';

import { useEffect, type RefObject } from 'react';

const SELECTOR = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusable(panel: HTMLElement): HTMLElement[] {
    const measure = panel.getClientRects().length > 0;
    return Array.from(panel.querySelectorAll<HTMLElement>(SELECTOR)).filter((node) =>
        node.tabIndex >= 0 && !node.closest('[hidden],[inert],[aria-hidden="true"]')
        && (!measure || node.getClientRects().length > 0)
        && getComputedStyle(node).visibility !== 'hidden',
    );
}

/** Only for portalled header search/drawer. Preserve existing background
 * state; focus when the actual portal panel has mounted, not before. */
export function useHeaderOverlayFocus(panel: HTMLElement | null, restoreRef: RefObject<HTMLElement | null>, initialSelector: string, onClose: () => void, fallbackRef?: RefObject<HTMLElement | null>) {
    useEffect(() => {
        if (!panel) return;
        const overlay = panel.closest('[data-header-overlay]');
        const target = restoreRef.current;
        const fallback = fallbackRef?.current;
        (panel.querySelector<HTMLElement>(initialSelector) ?? focusable(panel)[0] ?? panel).focus();
        const siblings = Array.from(document.body.children).filter((element): element is HTMLElement =>
            element instanceof HTMLElement && element !== overlay && !element.contains(panel)
            && !['SCRIPT', 'STYLE', 'LINK'].includes(element.tagName));
        const prior = siblings.map((element) => ({ element, inert: element.hasAttribute('inert'), aria: element.getAttribute('aria-hidden') }));
        prior.forEach(({element}) => { element.setAttribute('inert', ''); element.setAttribute('aria-hidden', 'true'); });
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                onClose();
                return;
            }
            if (event.key !== 'Tab') return;
            const nodes = focusable(panel);
            const first = nodes[0], last = nodes.at(-1);
            if (!first || !last) { event.preventDefault(); panel.focus(); return; }
            const active = document.activeElement;
            if (event.shiftKey && (active === first || active === panel || !panel.contains(active))) {
                event.preventDefault(); last.focus();
            } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
                event.preventDefault(); first.focus();
            }
        };
        const onFocus = (event: FocusEvent) => {
            if (event.target instanceof Node && !panel.contains(event.target)) (focusable(panel)[0] ?? panel).focus();
        };
        document.addEventListener('keydown', onKey);
        document.addEventListener('focusin', onFocus);
        return () => {
            document.removeEventListener('keydown', onKey);
            document.removeEventListener('focusin', onFocus);
            document.body.style.overflow = overflow;
            for (const {element, inert, aria} of prior) {
                if (!inert) element.removeAttribute('inert');
                if (aria === null) element.removeAttribute('aria-hidden');
                else element.setAttribute('aria-hidden', aria);
            }
            const restore = target?.isConnected ? target : fallback;
            if (restore?.isConnected && getComputedStyle(restore).display !== 'none') restore.focus();
        };
    }, [panel, restoreRef, initialSelector, onClose, fallbackRef]);
}

export function headerOverlayAlreadyOpen(): boolean {
    return Boolean(document.querySelector('[aria-modal="true"], [data-header-overlay-open="true"]'));
}
