// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { DesktopNav } from '@/components/layout/desktop-nav';
import type { NavNode } from '@/types/navigation';

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));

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
