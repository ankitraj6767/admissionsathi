// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AdminPageLauncher } from '@/components/admin/admin-page-launcher';
import { visibleAdminNavigation } from '@/lib/admin/navigation';

vi.mock('next/navigation', () => ({ useRouter: () => ({ prefetch: vi.fn() }) }));

describe('admin page launcher accessibility', () => {
    it('focuses search, filters live-permission links, supports arrows and restores focus on Escape', () => {
        const onClose = vi.fn();
        const button = document.createElement('button');
        document.body.append(button);
        button.focus();
        const { unmount } = render(<AdminPageLauncher groups={visibleAdminNavigation(['exam.read'])} onClose={onClose} />);
        const input = screen.getByRole('searchbox', { name: 'Search admin pages' });
        expect(input).toHaveFocus();
        expect(document.body.style.overflow).toBe('hidden');
        fireEvent.change(input, { target: { value: 'exam dates' } });
        expect(screen.getByRole('link', { name: /Exam dates/ })).toHaveAttribute('href', '/admin/exam-dates');
        expect(screen.queryByRole('link', { name: /Users/ })).not.toBeInTheDocument();
        fireEvent.keyDown(input, { key: 'ArrowDown' });
        expect(screen.getByRole('link', { name: /Exam dates/ })).toHaveFocus();
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(onClose).toHaveBeenCalledOnce();
        unmount();
        expect(button).toHaveFocus();
        expect(document.body.style.overflow).toBe('');
        button.remove();
    });
    it('keeps keyboard tab navigation in the open modal', () => {
        render(<AdminPageLauncher groups={visibleAdminNavigation([])} onClose={vi.fn()} />);
        const lastLink = screen.getByRole('link', { name: /Dashboard/ });
        lastLink.focus();
        fireEvent.keyDown(document, { key: 'Tab' });
        expect(screen.getByRole('button', { name: 'Close Find an admin page' })).toHaveFocus();
    });
});
