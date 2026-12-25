// @vitest-environment jsdom
import { act, render, screen, within, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { UserMenu } from '@/components/layout/user-menu';
import { HeaderSearch } from '@/components/search/header-search';
import { MobileNav } from '@/components/layout/mobile-nav';
import { DEFAULT_BRANDING } from '@/lib/branding';

const location = vi.hoisted(() => ({pathname:'/dashboard/bookings'}));
vi.mock('next/navigation', () => ({usePathname: () => location.pathname}));
vi.mock('next-auth/react', () => ({signOut:vi.fn()}));
vi.mock('@/lib/analytics/client', () => ({flushFirstParty:vi.fn()}));
vi.mock('@/components/search/search-box', () => ({SearchBox: ({onNavigate}: {onNavigate:()=>void}) => <><input role="combobox" aria-label="Search all" aria-expanded={false} aria-controls="test-search-results" /><button type="button" onClick={onNavigate}>Open result</button></>}));
vi.mock('@/components/ui/intent-link', () => ({
    IntentLink: ({href,children,...props}: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...props}>{children}</a>,
}));
const actor = {name:'Student Example',email:'student@example.invalid',isStaff:false};

beforeEach(()=> {location.pathname='/dashboard/bookings';});

describe('header account disclosure', () => {
    it('uses native links, ArrowDown and Escape, and marks the actual account route', async () => {
        const user = userEvent.setup();
        render(<UserMenu actor={actor} />);
        const trigger = screen.getByRole('button',{name:'Account for Student Example'});
        trigger.focus();
        await user.keyboard('{ArrowDown}');
        expect(screen.getByRole('link',{name:'My Dashboard'})).toHaveFocus();
        expect(screen.getByRole('link',{name:'My Bookings'})).toHaveAttribute('aria-current','page');
        expect(screen.getByRole('link',{name:'Notifications'})).toHaveAttribute('href','/dashboard/notifications');
        expect(screen.queryByRole('menu')).toBeNull();
        await user.keyboard('{Escape}');
        expect(trigger).toHaveFocus();
        expect(trigger).toHaveAttribute('aria-expanded','false');
    });

    it('closes on leaving the disclosure and resets on route/account changes', async () => {
        const user = userEvent.setup();
        const {rerender} = render(<><UserMenu actor={actor} /><button>Outside</button></>);
        await user.click(screen.getByRole('button',{name:'Account for Student Example'}));
        await user.keyboard('{ArrowDown}');
        expect(screen.getByRole('link',{name:'My Dashboard'})).toHaveFocus();
        act(() => screen.getByRole('button',{name:'Outside'}).focus());
        expect(screen.queryByRole('group',{name:'Account destinations'})).toBeNull();
        await user.click(screen.getByRole('button',{name:'Account for Student Example'}));
        location.pathname='/dashboard/saved';
        rerender(<><UserMenu actor={actor} /><button>Outside</button></>);
        expect(screen.queryByRole('group',{name:'Account destinations'})).toBeNull();
    });
});

describe('header search overlay', () => {
    it('moves focus to input, hides the page, traps Tab and restores on Escape', async () => {
        const user = userEvent.setup();
        const {container}=render(<HeaderSearch/>);
        const trigger=screen.getByRole('button',{name:'Search'});
        await user.click(trigger);
        const dialog=screen.getByRole('dialog',{name:'Site search'});
        const input=within(dialog).getByRole('combobox');
        expect(input).toHaveFocus();
        expect(container).toHaveAttribute('inert');
        const close=within(dialog).getByRole('button',{name:'Close search'});
        close.focus();
        await user.tab({shift:true});
        expect(within(dialog).getByRole('button',{name:'Open result'})).toHaveFocus();
        await user.tab();
        expect(close).toHaveFocus();
        await user.keyboard('{Escape}');
        expect(trigger).toHaveFocus();
        expect(container).not.toHaveAttribute('inert');
    });

    it('does not stack search over the mobile drawer on Ctrl-K', async () => {
        const user=userEvent.setup();
        render(<><HeaderSearch/><MobileNav items={[]} isAuthenticated={false} isStaff={false} isSessionLoading={false} branding={DEFAULT_BRANDING}/></>);
        await user.click(screen.getByRole('button',{name:'Open menu'}));
        expect(screen.getByRole('dialog',{name:'Site menu'})).toBeInTheDocument();
        fireEvent.keyDown(document,{key:'k',ctrlKey:true});
        expect(screen.queryByRole('dialog',{name:'Site search'})).toBeNull();
        await user.keyboard('{Escape}');
        expect(screen.getByRole('button',{name:'Open menu'})).toHaveFocus();
    });
});
