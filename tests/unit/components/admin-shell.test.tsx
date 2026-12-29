// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminShell } from '@/components/admin/admin-shell';
import { DEFAULT_BRANDING } from '@/lib/branding';

vi.mock('next/navigation', () => ({ usePathname: () => '/admin/exams', useRouter: () => ({ prefetch: vi.fn() }) }));
vi.mock('@/actions/auth.actions', () => ({ signOutAction: vi.fn() }));
const props = {
    actor: { name: 'Exam Reader', email: 'reader@example.invalid', roles: ['content_editor'], permissions: ['exam.read'] },
    badges: { newLeads: 0, pendingReviews: 0, draftContent: 0 },
    branding: DEFAULT_BRANDING,
};
beforeEach(() => window.localStorage.clear());

describe('admin shell mobile and compact navigation', () => {
    it('keeps full mobile menu labels even with compact desktop preference and restores trigger focus', () => {
        window.localStorage.setItem('as_admin_sidebar', 'collapsed');
        render(<AdminShell {...props}><p>Admin content</p></AdminShell>);
        const trigger = screen.getByRole('button', { name: 'Open admin menu' });
        trigger.focus();
        fireEvent.click(trigger);
        const drawer = screen.getByRole('dialog', { name: 'Admin menu' });
        expect(within(drawer).getByRole('heading', { name: 'Admin menu' })).toHaveClass('text-white');
        expect(within(drawer).getByRole('link', { name: 'Exam dates' })).toHaveClass('min-h-11', 'lg:min-h-10');
        expect(within(drawer).getByRole('button', { name: 'Close Admin menu' })).toHaveClass('h-11', 'w-11');
        const groupToggle = within(drawer).getAllByRole('button').find(button => button.hasAttribute('aria-controls'));
        expect(groupToggle).toHaveClass('min-h-11', 'lg:min-h-8');
        expect(within(drawer).getByRole('button', { name: 'Close Admin menu' })).toHaveFocus();
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(screen.queryByRole('dialog', { name: 'Admin menu' })).not.toBeInTheDocument();
        expect(trigger).toHaveFocus();
    });
    it('isolates the background and restores original attributes and trigger focus across drawer-to-launcher switch', () => {
        render(<AdminShell {...props}><p>Admin content</p></AdminShell>);
        const trigger = screen.getByRole('button', { name: 'Open admin menu' });
        const header = screen.getByRole('banner');
        const background=header.parentElement!;
        background.setAttribute('aria-hidden','false');
        const aside=screen.getByRole('complementary');
        aside.setAttribute('inert','original');
        trigger.focus();
        fireEvent.click(trigger);
        const drawer=screen.getByRole('dialog',{name:'Admin menu'});
        expect(background).toHaveAttribute('inert','');
        expect(background).toHaveAttribute('aria-hidden','true');
        expect(aside).toHaveAttribute('aria-hidden','true');
        expect(screen.queryByRole('banner')).not.toBeInTheDocument();
        trigger.focus();
        expect(drawer.contains(document.activeElement)).toBe(true);
        fireEvent.keyDown(document,{key:'k',ctrlKey:true});
        const launcher=screen.getByRole('dialog',{name:'Find an admin page'});
        expect(within(launcher).getByRole('searchbox')).toHaveFocus();
        expect(screen.getAllByRole('dialog')).toHaveLength(1);
        expect(background).toHaveAttribute('inert','');
        fireEvent.keyDown(document,{key:'Escape'});
        expect(background).not.toHaveAttribute('inert');
        expect(background).toHaveAttribute('aria-hidden','false');
        expect(aside).toHaveAttribute('inert','original');
        expect(aside).not.toHaveAttribute('aria-hidden');
        expect(trigger).toHaveFocus();
    });
    it('shows a permission-safe workspace context and avoids costly backdrop filtering in the sticky toolbar', () => {
        const { rerender } = render(<AdminShell {...props}><p>Admin content</p></AdminShell>);
        const header = screen.getByRole('banner');
        expect(header).not.toHaveClass('backdrop-blur');
        const labels = within(header).getAllByRole('group', { name: 'Current workspace section' });
        expect(labels).toHaveLength(2);
        for (const label of labels) {
            expect(label).toHaveTextContent('Catalogue');
            expect(label).toHaveTextContent('Exams');
        }
        rerender(<AdminShell {...props} actor={{ ...props.actor, permissions: [] }}><p>Admin content</p></AdminShell>);
        for (const label of labels) {
            expect(label).not.toHaveTextContent('Exams');
            expect(label).toHaveTextContent('Admin workspace');
        }
    });
    it('does not stack the launcher over another active modal',()=>{
        render(<AdminShell {...props}><div role="dialog" aria-modal="true" aria-label="Media picker">Synthetic modal</div></AdminShell>);
        fireEvent.keyDown(document,{key:'k',ctrlKey:true});
        expect(screen.getAllByRole('dialog')).toHaveLength(1);
        expect(screen.queryByRole('dialog',{name:'Find an admin page'})).not.toBeInTheDocument();
    });
    it('uses larger mobile header controls without changing permission-gated routes or desktop density', () => {
        const { rerender } = render(<AdminShell {...props} actor={{ ...props.actor, permissions: ['exam.read', 'notification.manage'] }}><p>Admin content</p></AdminShell>);
        const header = screen.getByRole('banner');
        expect(within(header).getByRole('button', { name: 'Open admin menu' })).toHaveClass('h-11', 'w-11');
        expect(within(header).getByRole('button', { name: 'Find an admin page' })).toHaveClass('h-11', 'min-w-11', 'lg:h-10');
        expect(within(header).getByRole('link', { name: 'View public website' })).toHaveClass('h-11', 'min-w-11', 'lg:h-10');
        expect(within(header).getByRole('link', { name: 'Notifications' })).toHaveClass('h-11', 'w-11', 'lg:h-10', 'lg:w-10');
        expect(within(header).getByRole('button', { name: 'Sign out' })).toHaveClass('h-11', 'w-11', 'lg:h-8', 'lg:w-8');
        rerender(<AdminShell {...props}><p>Admin content</p></AdminShell>);
        expect(within(header).queryByRole('link', { name: 'Notifications' })).not.toBeInTheDocument();
    });
    it('keeps navigation and selected link focus available while branding and badge promises stream', async () => {
        let finishBadges!: (value: { newLeads: number; pendingReviews: number; draftContent: number }) => void;
        let finishBranding!: (value: typeof DEFAULT_BRANDING) => void;
        const badges = new Promise<{ newLeads: number; pendingReviews: number; draftContent: number }>(resolve => { finishBadges = resolve; });
        const branding = new Promise<typeof DEFAULT_BRANDING>(resolve => { finishBranding = resolve; });
        await act(async () => {
            render(<AdminShell {...props} actor={{ ...props.actor, permissions: ['lead.read'] }} badges={badges} branding={branding}><p>Authorized content now</p></AdminShell>);
        });
        expect(screen.getByText('Authorized content now')).toBeInTheDocument();
        const lead = screen.getByRole('link', { name: 'Leads' });
        lead.focus();
        await act(async () => {
            finishBadges({ newLeads: 4, pendingReviews: 0, draftContent: 0 });
            finishBranding({ ...DEFAULT_BRANDING, name: 'Fixture brand' });
        });
        expect(await screen.findByRole('link', { name: /Leads[ ,]+4 new leads/i })).toBe(lead);
        expect(lead).toHaveFocus();
        expect(screen.getByText('Fixture')).toBeInTheDocument();
    });
    it('opens permission-filtered page search with the keyboard shortcut', () => {
        render(<AdminShell {...props}><p>Admin content</p></AdminShell>);
        fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
        const modal = screen.getByRole('dialog', { name: 'Find an admin page' });
        expect(within(modal).getByRole('heading', { name: 'Find an admin page' })).toHaveClass('text-ink');
        expect(within(modal).getByRole('searchbox')).toHaveFocus();
        expect(within(modal).queryByRole('link', { name: /Users/ })).not.toBeInTheDocument();
    });
});
