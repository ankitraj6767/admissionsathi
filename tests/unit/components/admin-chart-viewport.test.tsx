// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentType } from 'react';

const mocks = vi.hoisted(() => ({ mount: vi.fn() }));
vi.mock('next/dynamic', () => ({
    default: () => ((props: { data: unknown }) => {
        mocks.mount(props.data);
        return <div data-testid="rendered-chart">Chart data ready</div>;
    }) as ComponentType<{ data: unknown }>,
}));

import { EventBarChart, LeadTrendChart, SourceBreakdownChart } from '@/components/admin/dashboard-charts-lazy';

type TestEntry = Pick<IntersectionObserverEntry, 'target' | 'isIntersecting'>;
const observers: MockObserver[] = [];
class MockObserver {
    target: Element | null = null;
    observe = vi.fn((target: Element) => { this.target = target; });
    disconnect = vi.fn();
    constructor(private callback: (entries: TestEntry[]) => void, public options: IntersectionObserverInit) {
        observers.push(this);
    }
    intersect(isIntersecting: boolean) {
        if (this.target) this.callback([{ target: this.target, isIntersecting }]);
    }
}
const leads = [{ date: '2026-12-27', count: 5 }];
const events = [{ name: 'page_view', count: 17 }];
const sources = [{ source: 'website', count: 3 }];

beforeEach(() => {
    observers.length = 0;
    mocks.mount.mockClear();
    vi.stubGlobal('IntersectionObserver', MockObserver);
});
afterEach(() => vi.unstubAllGlobals());

describe('admin chart viewport loading', () => {
    it('keeps stable SSR placeholders and does not mount offscreen charts', () => {
        const html = renderToString(<LeadTrendChart data={leads} />);
        expect(html).toContain('Load chart');
        expect(html).not.toContain('Chart data ready');
        expect(mocks.mount).not.toHaveBeenCalled();
        render(<><LeadTrendChart data={leads} /><EventBarChart data={events} /><SourceBreakdownChart data={sources} /></>);
        const lead = screen.getByRole('group', { name: 'Lead volume chart' });
        const event = screen.getByRole('group', { name: 'Tracked events chart' });
        expect(lead).toHaveClass('h-[220px]');
        expect(event).toHaveClass('h-[240px]');
        expect(mocks.mount).not.toHaveBeenCalled();
        expect(observers).toHaveLength(3);
        expect(observers[0]?.options.rootMargin).toBe('240px 0px');
        act(() => observers[0]?.intersect(false));
        expect(mocks.mount).not.toHaveBeenCalled();
        act(() => observers[0]?.intersect(true));
        expect(within(lead).getByTestId('rendered-chart')).toBeInTheDocument();
        expect(within(event).queryByTestId('rendered-chart')).toBeNull();
        expect(mocks.mount).toHaveBeenCalledExactlyOnceWith(leads);
        expect(observers[0]?.disconnect).toHaveBeenCalled();
        act(() => observers[0]?.intersect(false));
        expect(within(lead).getByTestId('rendered-chart')).toBeInTheDocument();
        expect(mocks.mount).toHaveBeenCalledTimes(1);
    });

    it('provides an explicit keyboard-accessible load action and preserves focus', () => {
        render(<EventBarChart data={events} />);
        const button = screen.getByRole('button', { name: 'Load tracked events chart' });
        const slot = screen.getByRole('group', { name: 'Tracked events chart' });
        button.focus();
        expect(button).toHaveFocus();
        fireEvent.click(button);
        expect(slot).toHaveFocus();
        expect(within(slot).getByTestId('rendered-chart')).toBeInTheDocument();
        expect(mocks.mount).toHaveBeenCalledExactlyOnceWith(events);
    });

    it('loads normally when IntersectionObserver is unavailable', async () => {
        vi.stubGlobal('IntersectionObserver', undefined);
        render(<SourceBreakdownChart data={sources} />);
        expect(await screen.findByTestId('rendered-chart')).toBeInTheDocument();
        expect(mocks.mount).toHaveBeenCalledExactlyOnceWith(sources);
    });

    it('disconnects unopened observers on navigation and ignores late callbacks', () => {
        const { unmount } = render(<LeadTrendChart data={leads} />);
        const observer = observers[0]!;
        unmount();
        expect(observer.disconnect).toHaveBeenCalled();
        act(() => observer.intersect(true));
        expect(mocks.mount).not.toHaveBeenCalled();
    });
});
