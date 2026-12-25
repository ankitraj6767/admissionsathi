// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const action = vi.hoisted(() => vi.fn());
vi.mock('@/actions/account.actions', () => ({ resetPasswordAction: action }));
import { ResetPasswordForm } from '@/components/auth/reset-password-form';
const token = 'x'.repeat(43);
beforeEach(() => { vi.resetAllMocks(); window.history.replaceState(null, '', '/reset-password'); });

function fill() {
    fireEvent.change(screen.getByLabelText(/^New password/), { target: { value: 'Password123' } });
    fireEvent.change(screen.getByLabelText(/^Confirm new password/), { target: { value: 'Password123' } });
}
describe('reset-password route form', () => {
    it('requires explicit submit with the fragment token, never posts automatically or exposes it in markup', async () => {
        window.history.replaceState(null, '', '/reset-password#token=' + token);
        action.mockResolvedValue({ ok: true, message: 'Password updated. Sign in again.', data: null });
        const view = render(<ResetPasswordForm />);
        expect(action).not.toHaveBeenCalled();
        expect(view.container.innerHTML).not.toContain(token);
        fill(); fireEvent.click(screen.getByRole('button', { name: 'Reset password' }));
        await waitFor(() => expect(action).toHaveBeenCalledWith({ token, password: 'Password123', confirmPassword: 'Password123' }));
        expect(await screen.findByRole('status')).toHaveTextContent('Password updated.');
        expect(window.location.hash).toBe('');
        expect(screen.getByRole('link', { name: 'Sign in again' })).toHaveAttribute('href', '/login');
    });
    it('rejects missing or obsolete query tokens without sending credentials', () => {
        window.history.replaceState(null, '', '/reset-password?token=old-token');
        render(<ResetPasswordForm />);
        fill(); fireEvent.click(screen.getByRole('button', { name: 'Reset password' }));
        expect(screen.getByRole('alert')).toHaveTextContent('Open the full');
        expect(action).not.toHaveBeenCalled();
    });
});
