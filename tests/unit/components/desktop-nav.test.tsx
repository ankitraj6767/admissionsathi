// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { DesktopNav } from '@/components/layout/desktop-nav';
import userEvent from '@testing-library/user-event';
import type { NavNode } from '@/types/navigation';

const location = vi.hoisted(() => ({ pathname: '/' }));
vi.mock('next/navigation', () => ({ usePathname: () => location.pathname }));

const link: NavNode = { id: 'match', label: 'Find my college match', url: '/college-match', itemType: 'link', visibility: 'public', children: [], isNew: false, isFeatured: true, openInNewTab: false };
const parent: NavNode = { ...link, id: 'colleges', label: 'Colleges', url: '/colleges', itemType: 'mega', children: [link] };

it('opens a disclosure, exposes native links and restores keyboard focus on Escape', () => {
    render(<DesktopNav items={[parent]} />);
    const trigger = screen.getByRole('button', { name: 'Colleges' });
    trigger.focus();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const child = screen.getByRole('link', { name: 'Find my college match' });
    expect(child).toHaveAttribute('href', '/college-match');
    child.focus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole('link', { name: 'Find my college match' })).not.toBeInTheDocument();
});


it('pins a hover-open disclosure on its first pointer click instead of immediately closing', async () => {
    location.pathname = '/';
    const user = userEvent.setup();
    render(<DesktopNav items={[parent]} />);
    const trigger = screen.getByRole('button', { name: 'Colleges' });
    await user.hover(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

it('opens and focuses native links with ArrowDown, preserves the parent and nested CMS URLs, and marks the current leaf', async () => {
    location.pathname = '/college-match';
    const heading: NavNode = { ...link, id:'group', label:'Tools', url:'#', itemType:'heading', children:[link] };
    const deeper: NavNode = { ...parent, children:[heading] };
    render(<DesktopNav items={[deeper]} />);
    const trigger = screen.getByRole('button', { name:'Colleges' });
    trigger.focus();
    fireEvent.keyDown(trigger, {key:'ArrowDown'});
    const overview = await screen.findByRole('link', {name:'Explore Colleges'});
    expect(overview).toHaveAttribute('href','/colleges');
    expect(overview).toHaveFocus();
    expect(screen.getByRole('link',{name:'Find my college match'})).toHaveAttribute('aria-current','page');
    expect(screen.queryByRole('link',{name:'Tools'})).toBeNull();
    location.pathname = '/';
});

it('clamps a dropdown by actual trigger bounds rather than its menu index', () => {
    location.pathname = '/';
    const original = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { configurable:true, value:1280 });
    try {
        render(<DesktopNav items={[{...parent,itemType:'dropdown'}]} />);
        const trigger = screen.getByRole('button', {name:'Colleges'});
        vi.spyOn(trigger,'getBoundingClientRect').mockReturnValue({left:1210,right:1270,top:32,bottom:96,width:60,height:64,x:1210,y:32,toJSON:()=>({})} as DOMRect);
        fireEvent.click(trigger);
        const panel = within(screen.getByRole('navigation')).getByRole('group',{name:'Colleges'});
        expect(panel.style.left).toBe('980px');
        expect(panel.style.width).toBe('288px');
    } finally { Object.defineProperty(window, 'innerWidth', { configurable:true, value:original }); }
});
