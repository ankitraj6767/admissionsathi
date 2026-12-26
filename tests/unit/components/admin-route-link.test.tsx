// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminRouteLink } from '@/components/admin/admin-route-link';

const { prefetch } = vi.hoisted(() => ({ prefetch: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ prefetch }) }));

beforeEach(() => { vi.useFakeTimers(); prefetch.mockClear(); });
afterEach(() => { vi.useRealTimers(); });

function advance(ms: number) { act(() => vi.advanceTimersByTime(ms)); }

describe('bounded admin route intent', () => {
    it('does not fetch all mounted links or pointer flyovers; sustained intent requests only AUTO', () => {
        render(<><AdminRouteLink href="/admin/colleges">Colleges</AdminRouteLink><AdminRouteLink href="/admin/programmes">Programmes</AdminRouteLink></>);
        const colleges = screen.getByRole('link', { name: 'Colleges' });
        const programmes = screen.getByRole('link', { name: 'Programmes' });
        advance(1000);
        expect(prefetch).not.toHaveBeenCalled();
        fireEvent.mouseEnter(colleges);
        advance(80);
        fireEvent.mouseLeave(colleges);
        fireEvent.mouseEnter(programmes);
        advance(200);
        expect(prefetch).toHaveBeenCalledExactlyOnceWith('/admin/programmes');
    });

    it('handles deliberate keyboard focus and cancels abandoned focus', () => {
        render(<AdminRouteLink href="/admin/exams">Exams</AdminRouteLink>);
        const exams = screen.getByRole('link', { name: 'Exams' });
        fireEvent.focus(exams);
        advance(100);
        fireEvent.blur(exams);
        advance(200);
        expect(prefetch).not.toHaveBeenCalled();
        fireEvent.focus(exams);
        advance(200);
        expect(prefetch).toHaveBeenCalledExactlyOnceWith('/admin/exams');
    });

    it('does not prefetch current links or links carrying search parameters', () => {
        render(<><AdminRouteLink href="/admin/exams" aria-current="page">Exams</AdminRouteLink><AdminRouteLink href="/admin/leads?q=secret">Search</AdminRouteLink></>);
        for (const name of ['Exams', 'Search']) fireEvent.mouseEnter(screen.getByRole('link', { name }));
        advance(200);
        expect(prefetch).not.toHaveBeenCalled();
    });

    it('clears a pending timer on route change or unmount', () => {
        const { rerender, unmount } = render(<AdminRouteLink href="/admin/colleges">Colleges</AdminRouteLink>);
        fireEvent.mouseEnter(screen.getByRole('link'));
        rerender(<AdminRouteLink href="/admin/exams">Exams</AdminRouteLink>);
        advance(200);
        expect(prefetch).not.toHaveBeenCalled();
        fireEvent.focus(screen.getByRole('link'));
        unmount();
        advance(200);
        expect(prefetch).not.toHaveBeenCalled();
    });
});
