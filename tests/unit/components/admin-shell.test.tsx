// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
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
        expect(within(drawer).getByRole('link', { name: 'Exam dates' })).toBeInTheDocument();
        expect(within(drawer).getByRole('button', { name: 'Close Admin menu' })).toHaveFocus();
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(screen.queryByRole('dialog', { name: 'Admin menu' })).not.toBeInTheDocument();
        expect(trigger).toHaveFocus();
    });
    it('opens permission-filtered page search with the keyboard shortcut', () => {
        render(<AdminShell {...props}><p>Admin content</p></AdminShell>);
        fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
        const modal = screen.getByRole('dialog', { name: 'Find an admin page' });
        expect(within(modal).getByRole('searchbox')).toHaveFocus();
        expect(within(modal).queryByRole('link', { name: /Users/ })).not.toBeInTheDocument();
    });
});
