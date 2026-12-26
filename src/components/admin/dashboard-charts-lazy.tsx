'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';

/** Keep the Recharts module and SVG measurement off the critical path until
 * each chart approaches the viewport. Data is still authorized and loaded
 * by the server at the same time as before; this only defers client work. */
type ChartHeight = 'h-[220px]' | 'h-[240px]';
const PRELOAD_MARGIN = '240px 0px';

function ChartFallback({ height = 'h-[220px]' }: { height?: ChartHeight }) {
    return <div className={`skeleton ${height} w-full rounded-[12px]`} role="status">
        <span className="sr-only">Loading chart</span>
    </div>;
}

const DynamicLeadTrendChart = dynamic(
    () => import('./dashboard-charts').then((m) => m.LeadTrendChart),
    { ssr: false, loading: () => <ChartFallback /> },
);

const DynamicEventBarChart = dynamic(
    () => import('./dashboard-charts').then((m) => m.EventBarChart),
    { ssr: false, loading: () => <ChartFallback height="h-[240px]" /> },
);

const DynamicSourceBreakdownChart = dynamic(
    () => import('./dashboard-charts').then((m) => m.SourceBreakdownChart),
    { ssr: false, loading: () => <ChartFallback /> },
);

/** The slot is stable before hydration, during loading, and after the chart
 * mounts. A keyboard/screen-reader user can explicitly load an offscreen
 * chart without waiting for an observer; older browsers simply load normally.
 * Once activated, avoid unmounting on scroll and repeating chart measure/animation. */
function ChartViewport({ height, label, children }: { height: ChartHeight; label: string; children: ReactNode }) {
    const target = useRef<HTMLDivElement>(null);
    const [activated, setActivated] = useState(false);

    const activate = useCallback(() => {
        // The only focusable placeholder is the explicit load button. Keep
        // focus in the same chart slot if it disappears as the chart mounts.
        const element = target.current;
        if (element && element.contains(document.activeElement) && document.activeElement !== element) {
            element.focus({ preventScroll: true });
        }
        setActivated(true);
    }, []);

    useEffect(() => {
        if (activated) return;
        const element = target.current;
        let active = true;
        if (!element || typeof IntersectionObserver !== 'function') {
            // Schedule after hydration so SSR and the first client render
            // retain the same placeholder even on browsers without the API.
            queueMicrotask(() => { if (active) activate(); });
            return () => { active = false; };
        }

        const observer = new IntersectionObserver(entries => {
            if (!active || !entries.some(entry => entry.target === element && entry.isIntersecting)) return;
            observer.disconnect();
            activate();
        }, { rootMargin: PRELOAD_MARGIN });
        observer.observe(element);
        return () => {
            active = false;
            observer.disconnect();
        };
    }, [activated, activate]);

    return <div ref={target} role="group" aria-label={label} tabIndex={-1}
        className={`${height} w-full min-w-0 rounded-xl focus-visible:outline-2 focus-visible:outline-navy-500`}>
        {activated ? children : (
            <div className="grid h-full place-items-center rounded-xl border border-dashed border-line bg-page">
                <button type="button" onClick={activate} aria-label={`Load ${label.toLowerCase()}`}
                    className="min-h-11 rounded-lg px-4 text-sm font-semibold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-500">
                    Load chart
                </button>
            </div>
        )}
    </div>;
}

export function LeadTrendChart(props: ComponentProps<typeof DynamicLeadTrendChart>) {
    return <ChartViewport height="h-[220px]" label="Lead volume chart"><DynamicLeadTrendChart {...props} /></ChartViewport>;
}

export function EventBarChart(props: ComponentProps<typeof DynamicEventBarChart>) {
    return <ChartViewport height="h-[240px]" label="Tracked events chart"><DynamicEventBarChart {...props} /></ChartViewport>;
}

export function SourceBreakdownChart(props: ComponentProps<typeof DynamicSourceBreakdownChart>) {
    return <ChartViewport height="h-[220px]" label="Lead sources chart"><DynamicSourceBreakdownChart {...props} /></ChartViewport>;
}
