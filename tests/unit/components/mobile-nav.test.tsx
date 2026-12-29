// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import userEvent from '@testing-library/user-event';
import type { NavNode } from '@/types/navigation';
const location = vi.hoisted(() => ({pathname:'/'}));
vi.mock('next/navigation', () => ({ usePathname: () => location.pathname }));
vi.mock('next-auth/react', () => ({ signOut: vi.fn() }));
vi.mock('@/lib/analytics/client', () => ({ flushFirstParty: vi.fn() }));
vi.mock('@/components/ui/intent-link', () => ({
    IntentLink: ({href,children,onClick,...props}: React.AnchorHTMLAttributes<HTMLAnchorElement>) =>
        <a href={href} {...props} onClick={(event) => { event.preventDefault(); onClick?.(event); }}>{children}</a>,
}));
beforeEach(() => { location.pathname = '/'; });

import { MobileNav } from '@/components/layout/mobile-nav';
import { DEFAULT_BRANDING } from '@/lib/branding';

describe('MobileNav account destinations', () => {
    it('shows both admin and user dashboards to signed-in staff', async () => {
        render(
            <MobileNav
                items={[]}
                isAuthenticated
                isStaff
                isSessionLoading={false}
                phone="+91 90000 00000"
                branding={DEFAULT_BRANDING}
            />,
        );

        fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));

        expect(await screen.findByRole('link', { name: 'Admin Dashboard' })).toHaveAttribute('href', '/admin');
        expect(screen.getByRole('link', { name: 'User Dashboard' })).toHaveAttribute('href', '/dashboard');
    });

    it('keeps the admin destination hidden from student accounts', async () => {
        render(
            <MobileNav
                items={[]}
                isAuthenticated
                isStaff={false} isSessionLoading={false}
                branding={DEFAULT_BRANDING}
            />,
        );

        fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));

        expect(await screen.findByRole('link', { name: 'My Dashboard' })).toHaveAttribute('href', '/dashboard');
        expect(screen.queryByRole('link', { name: 'Admin Dashboard' })).not.toBeInTheDocument();
    });
});

const leaf: NavNode = {id:'match',label:'Find my college match',url:'/college-match',itemType:'link',visibility:'public',children:[],isNew:false,isFeatured:true,openInNewTab:false};
const branch: NavNode = {...leaf,id:'colleges',label:'Colleges',url:'/colleges',itemType:'mega',children:[leaf]};
const props = {items:[branch],isAuthenticated:false,isStaff:false,isSessionLoading:false,branding:DEFAULT_BRANDING};

it('focuses close, makes background inert, traps Tab and restores the opener', async () => {
    const user = userEvent.setup();
    const {container} = render(<MobileNav {...props} />);
    const opener = screen.getByRole('button',{name:'Open menu'});
    await user.click(opener);
    const dialog = screen.getByRole('dialog',{name:'Site menu'});
    expect(within(dialog).getByRole('button',{name:'Close menu'})).toHaveFocus();
    expect(container).toHaveAttribute('inert');
    const first = within(dialog).getByRole('link',{name:/Admission Sathi home/i});
    const last = within(dialog).getByRole('link',{name:'Login / Sign up'});
    first.focus();
    await user.tab({shift:true});
    expect(last).toHaveFocus();
    await user.tab();
    expect(first).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(opener).toHaveFocus();
    expect(container).not.toHaveAttribute('inert');
});

it('opens the active section and never reopens a previous drawer on back navigation', async () => {
    const user = userEvent.setup();
    location.pathname = '/college-match';
    const {rerender} = render(<MobileNav {...props} />);
    await user.click(screen.getByRole('button',{name:'Open menu'}));
    expect(screen.getByRole('button',{name:'Colleges'})).toHaveAttribute('aria-expanded','true');
    expect(screen.getByRole('link',{name:'Find my college match'})).toHaveAttribute('aria-current','page');
    location.pathname = '/courses'; rerender(<MobileNav {...props} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    location.pathname = '/college-match'; rerender(<MobileNav {...props} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button',{name:'Open menu'})).toHaveAttribute('aria-expanded','false');
});

it('closes even when a footer action links to the already open page', async () => {
    const user = userEvent.setup();
    location.pathname = '/book-counselling';
    render(<MobileNav {...props} />);
    await user.click(screen.getByRole('button',{name:'Open menu'}));
    await user.click(screen.getByRole('link',{name:'Book Free Counselling'}));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button',{name:'Open menu'})).toHaveFocus();
});

it('groups long menus by CMS purpose and native keyboard activation exposes only one group', async () => {
    location.pathname = '/wbjee-historical-ranks';
    const user = userEvent.setup();
    const rank = { ...leaf, id: 'wbjee', label: 'WBJEE historical ranks', url: '/wbjee-historical-ranks', columnGroup: 'Historical rank evidence' };
    const planning = { ...leaf, id: 'planner', label: 'Planner', url: '/admission-planner', columnGroup: 'My editor planning group' };
    const nested = { ...leaf, id: 'parent', label: 'Source guide', url: '#', children: [rank], columnGroup: 'Historical rank evidence' };
    const grouped = { ...branch, id: 'predictors', label: 'Predictors', url: '/predictors', children: [nested, planning] };
    render(<MobileNav {...props} items={[grouped]} />);
    const opener = screen.getByRole('button', { name: 'Open menu' });
    await user.click(opener);
    const historical = screen.getByRole('button', { name: /Historical rank evidence/ });
    const planner = screen.getByRole('button', { name: /My editor planning group/ });
    expect(historical).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'WBJEE historical ranks' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('link', { name: 'Planner' })).toBeNull();
    planner.focus();
    await user.keyboard('{Enter}');
    expect(planner).toHaveAttribute('aria-expanded', 'true');
    expect(historical).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('link', { name: 'Planner' })).toHaveAttribute('href', '/admission-planner');
    await user.click(screen.getByRole('link', { name: 'Planner' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
});

it('promotes only exact unrestricted CMS destinations, retaining labels and native new-tab links', async () => {
    const user = userEvent.setup();
    location.pathname = '/courses';
    const courses = { ...leaf, id: 'courses', label: 'Programmes', url: '/courses', openInNewTab: true };
    const exact = { ...branch, children: [courses] };
    const restricted = { ...leaf, id: 'exam-staff', label: 'Staff exams', url: '/exams', visibility: 'staff' as const };
    const queryOnly = { ...leaf, id: 'predictors-query', label: 'Filtered predictors', url: '/predictors?mode=rank' };
    const privateAncestor = { ...branch, id: 'private', label: 'Staff', url: '#', visibility: 'staff' as const,
        children: [{ ...leaf, id: 'exam-child', label: 'Exam child', url: '/exams' }] };
    render(<MobileNav {...props} items={[exact, restricted, queryOnly, privateAncestor]} />);
    await user.click(screen.getByRole('button', {name:'Open menu'}));
    const rail = screen.getByRole('region', {name:'Quick discovery'});
    expect(within(rail).getAllByRole('link')).toHaveLength(2);
    expect(within(rail).getByRole('link', {name:'Colleges'})).toHaveAttribute('href', '/colleges');
    const programme = within(rail).getByRole('link', {name:'Programmes'});
    expect(programme).toHaveAttribute('href', '/courses');
    expect(programme).toHaveAttribute('target', '_blank');
    expect(programme).toHaveAttribute('rel','noopener noreferrer');
    expect(programme).toHaveAttribute('aria-current','page');
    await user.click(programme);
    expect(screen.getByRole('dialog', {name:'Site menu'})).toBeInTheDocument();
    await user.click(within(rail).getByRole('link', {name:'Colleges'}));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', {name:'Open menu'})).toHaveFocus();
});

it('does not invent quick destinations when no exact published campus links are configured', async () => {
    const user = userEvent.setup();
    render(<MobileNav {...props} items={[leaf]} />);
    await user.click(screen.getByRole('button',{name:'Open menu'}));
    expect(screen.queryByRole('region',{name:'Quick discovery'})).toBeNull();
    expect(screen.getByRole('link',{name:'Find my college match'})).toHaveAttribute('href','/college-match');
});
