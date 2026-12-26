// @vitest-environment jsdom
import type { ComponentProps } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IntentLink } from '@/components/ui/intent-link';
import { publicPrefetchMode } from '@/lib/public-link-prefetch';

vi.mock('next/link', () => ({
    default: ({ prefetch, ...props }: ComponentProps<'a'> & { prefetch?: boolean | 'auto' }) =>
        <a {...props} data-prefetch={String(prefetch)} />,
}));

afterEach(() => vi.useRealTimers());

describe('public prefetch policy', () => {
    it.each(['/','/colleges','/courses','/exams','/admission-planner'])('prefetches the bounded browse route %s', href => {
        expect(publicPrefetchMode(href)).toBe('viewport');
    });

    it.each(['/college-match','/colleges/iit-bombay','/courses/b-tech','/exams/ailet','/colleges/iit-bombay/fees','/colleges/state/delhi','/courses/category/engineering','/exams/ailet/dates'])('permits intent only for %s', href => {
        expect(publicPrefetchMode(href)).toBe('intent');
    });

    it.each([
        '/admin', '/admin/colleges', '/dashboard', '/dashboard/profile', '/account', '/login',
        '/resource-access/x', '/newsletter/confirm/x', '/compare-colleges#token=abc',
        '/college-match?q=abc', '/scholarship-finder', '/admission-calendar', '/colleges?sort=rank', '/courses/b-tech?q=x', '/exams/ailet#private',
        '/colleges/iit-bombay/reviews', '/colleges/%2Fadmin', '/colleges/../admin',
        '//example.com/colleges', 'https://example.com/colleges', '/COLLEGES',
        '/colleges/', '/unverified-cms-slug', {pathname:'/colleges'},
    ])('disables speculation for %s', href => {
        expect(publicPrefetchMode(href)).toBe('none');
    });
});

describe('IntentLink', () => {
    it('uses Next AUTO prefetch for the bounded browse routes', () => {
        render(<IntentLink href="/courses">Courses</IntentLink>);
        expect(screen.getByRole('link', {name:'Courses'})).toHaveAttribute('data-prefetch', 'auto');
    });

    it('delays catalogue pointer prefetch, cancelling incidental hover', () => {
        vi.useFakeTimers();
        const handlers = { onMouseEnter: vi.fn(), onMouseLeave: vi.fn() };
        render(<IntentLink href="/exams/ailet" {...handlers}>AILET</IntentLink>);
        const link = screen.getByRole('link', { name: 'AILET' });
        expect(link).toHaveAttribute('data-prefetch', 'false');
        fireEvent.mouseEnter(link);
        act(() => vi.advanceTimersByTime(70));
        fireEvent.mouseLeave(link);
        act(() => vi.advanceTimersByTime(150));
        expect(link).toHaveAttribute('data-prefetch', 'false');
        fireEvent.mouseEnter(link);
        act(() => vi.advanceTimersByTime(120));
        expect(link).toHaveAttribute('data-prefetch', 'auto');
        expect(handlers.onMouseEnter).toHaveBeenCalledTimes(2);
        expect(handlers.onMouseLeave).toHaveBeenCalledOnce();
    });

    it('warms details on keyboard focus and touch, preserving caller handlers', () => {
        const onFocus = vi.fn();
        const onTouchStart = vi.fn();
        render(<><IntentLink href="/exams/ailet" onFocus={onFocus}>AILET</IntentLink><IntentLink href="/courses/b-tech" onTouchStart={onTouchStart}>B.Tech</IntentLink></>);
        const exam = screen.getByRole('link', {name:'AILET'});
        const course = screen.getByRole('link', {name:'B.Tech'});
        fireEvent.focus(exam);
        fireEvent.touchStart(course);
        expect(exam).toHaveAttribute('data-prefetch', 'auto');
        expect(course).toHaveAttribute('data-prefetch', 'auto');
        expect(onFocus).toHaveBeenCalledOnce();
        expect(onTouchStart).toHaveBeenCalledOnce();
    });

    it('respects reduced-data and slow network intent', () => {
        const original = Object.getOwnPropertyDescriptor(navigator, 'connection');
        Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData:true, effectiveType:'4g' } });
        try {
            render(<IntentLink href="/exams/ailet">AILET</IntentLink>);
            const link = screen.getByRole('link');
            fireEvent.focus(link); fireEvent.touchStart(link);
            expect(link).toHaveAttribute('data-prefetch','false');
        } finally {
            if(original) Object.defineProperty(navigator, 'connection', original);
            else Reflect.deleteProperty(navigator,'connection');
        }
    });

    it('does not prefetch reused link destinations without a new intent', () => {
        const {rerender} = render(<IntentLink href="/exams/ailet">AILET</IntentLink>);
        fireEvent.focus(screen.getByRole('link'));
        expect(screen.getByRole('link')).toHaveAttribute('data-prefetch','auto');
        rerender(<IntentLink href="/exams/clat">CLAT</IntentLink>);
        expect(screen.getByRole('link')).toHaveAttribute('data-prefetch','false');
        rerender(<IntentLink href="/exams/ailet">AILET</IntentLink>);
        expect(screen.getByRole('link')).toHaveAttribute('data-prefetch','false');
    });

    it('preserves no-speculation private, query and new-tab links through pointer, focus and touch', () => {
        render(<><IntentLink href="/dashboard">Dashboard</IntentLink><IntentLink href="/colleges?sort=rank">Ranked</IntentLink><IntentLink href="/colleges" target="_blank">New tab</IntentLink></>);
        for(const link of screen.getAllByRole('link')) {
            fireEvent.mouseEnter(link);
            fireEvent.focus(link);
            fireEvent.touchStart(link);
            expect(link).toHaveAttribute('data-prefetch','false');
        }
    });

    it('preserves the destination, accessibility attributes and activation handler', () => {
        const onClick = vi.fn((event: React.MouseEvent) => event.preventDefault());
        render(
            <IntentLink href="/exams/ailet?tab=dates#schedule" aria-label="AILET schedule" onClick={onClick}>
                Exam dates
            </IntentLink>,
        );
        const link = screen.getByRole('link', { name: 'AILET schedule' });
        expect(link).toHaveAttribute('href', '/exams/ailet?tab=dates#schedule');
        fireEvent.click(link);
        expect(onClick).toHaveBeenCalledOnce();
    });
});
