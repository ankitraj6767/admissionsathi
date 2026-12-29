// @vitest-environment jsdom
import type { ComponentProps } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IntentLink } from '@/components/ui/intent-link';
import { publicPrefetchMode } from '@/lib/public-link-prefetch';

const route=vi.hoisted(()=>({pathname:'/courses' as string|null}));
vi.mock('next/navigation',()=>({usePathname:()=>route.pathname}));

vi.mock('next/link', () => ({
    default: ({ prefetch, ...props }: ComponentProps<'a'> & { prefetch?: boolean | 'auto' }) =>
        <a {...props} data-prefetch={String(prefetch)} />,
}));

afterEach(() => {vi.useRealTimers();route.pathname='/courses';});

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

    it('suppresses only exact home self-prefetch and restores native AUTO from other routes without remounting the anchor', () => {
        route.pathname='/';
        const onClick=vi.fn((event:React.MouseEvent)=>event.preventDefault());
        const onFocus=vi.fn();
        const {rerender}=render(<IntentLink href="/" onClick={onClick} onFocus={onFocus} aria-label="Home">Home</IntentLink>);
        const anchor=screen.getByRole('link',{name:'Home'});
        expect(anchor).toHaveAttribute('href','/');
        expect(anchor).toHaveAttribute('data-prefetch','false');
        fireEvent.focus(anchor);fireEvent.click(anchor);
        expect(onFocus).toHaveBeenCalledOnce();expect(onClick).toHaveBeenCalledOnce();
        expect(anchor).toHaveAttribute('data-prefetch','false');
        route.pathname='/colleges';
        rerender(<IntentLink href="/" onClick={onClick} onFocus={onFocus} aria-label="Home">Home</IntentLink>);
        expect(screen.getByRole('link',{name:'Home'})).toBe(anchor);
        expect(anchor).toHaveAttribute('data-prefetch','auto');
        route.pathname='/';
        rerender(<IntentLink href="/" onClick={onClick} onFocus={onFocus} aria-label="Home">Home</IntentLink>);
        expect(anchor).toHaveAttribute('data-prefetch','false');
        route.pathname=null;
        rerender(<IntentLink href="/" onClick={onClick} onFocus={onFocus} aria-label="Home">Home</IntentLink>);
        expect(anchor).toHaveAttribute('data-prefetch','false');
    });

    it('does not alter other primary links or enable home aliases, downloads, new tabs and query links',()=>{
        route.pathname='/';
        render(<><IntentLink href="/colleges">Colleges</IntentLink><IntentLink href="/" target="_blank">New tab</IntentLink>
            <IntentLink href="/" download>Download</IntentLink><IntentLink href="/" as="/alternate">Alias</IntentLink>
            <IntentLink href="/?source=fixture">Query home</IntentLink></>);
        expect(screen.getByRole('link',{name:'Colleges'})).toHaveAttribute('data-prefetch','auto');
        for(const name of ['New tab','Download','Alias','Query home'])expect(screen.getByRole('link',{name})).toHaveAttribute('data-prefetch','false');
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

    it('keeps primary routes cold under data saving or slow 2G, then restores AUTO on connection recovery', () => {
        const original = Object.getOwnPropertyDescriptor(navigator, 'connection');
        const network = Object.assign(new EventTarget(), { saveData: true, effectiveType: '4g' });
        const add = vi.spyOn(network, 'addEventListener');
        const remove = vi.spyOn(network, 'removeEventListener');
        Object.defineProperty(navigator, 'connection', { configurable: true, value: network });
        try {
            route.pathname = '/courses';
            const click = vi.fn((event: React.MouseEvent) => event.preventDefault());
            const {unmount} = render(<><IntentLink href="/" onClick={click}>Home</IntentLink><IntentLink href="/colleges" onClick={click}>Colleges</IntentLink></>);
            const links = screen.getAllByRole('link');
            expect(links.every(link => link.getAttribute('data-prefetch') === 'false')).toBe(true);
            expect(add).toHaveBeenCalledTimes(1);
            fireEvent.click(links[0]); fireEvent.click(links[1], { ctrlKey: true });
            expect(click).toHaveBeenCalledTimes(2);
            network.saveData = false;
            network.effectiveType = 'slow-2g';
            act(() => network.dispatchEvent(new Event('change')));
            expect(links.every(link => link.getAttribute('data-prefetch') === 'false')).toBe(true);
            network.effectiveType = '4g';
            act(() => network.dispatchEvent(new Event('change')));
            expect(links.every(link => link.getAttribute('data-prefetch') === 'auto')).toBe(true);
            expect(screen.getAllByRole('link')[0]).toBe(links[0]);
            network.effectiveType = '2g';
            act(() => network.dispatchEvent(new Event('change')));
            expect(links.every(link => link.getAttribute('data-prefetch') === 'false')).toBe(true);
            unmount();
            expect(remove).toHaveBeenCalledTimes(1);
        } finally {
            if (original) Object.defineProperty(navigator, 'connection', original);
            else Reflect.deleteProperty(navigator, 'connection');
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
