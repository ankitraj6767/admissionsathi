// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocked = vi.hoisted(() => ({ request: vi.fn(), verify: vi.fn(), actor: vi.fn() }));
vi.mock('@/actions/mailbox-verification.actions', () => ({
    requestMailboxVerificationAction: mocked.request, verifyMailboxAction: mocked.verify,
}));
vi.mock('@/lib/auth/session', () => ({ getCurrentActor: mocked.actor }));
import { MailboxVerificationRequest } from '@/components/dashboard/mailbox-verification-request';
import VerifyEmailPage from '@/app/(auth)/verify-email/page';

const token = 'a'.repeat(43);
beforeEach(() => {
    vi.resetAllMocks();
    window.history.replaceState(null, '', '/verify-email');
});

describe('explicit verification request', () => {
    it('does not expose a send button when real delivery is unavailable', () => {
        render(<MailboxVerificationRequest available={false}/>);
        expect(screen.getByText(/Email verification delivery is currently unavailable/)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Request verification link' })).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Contact support' })).toHaveAttribute('href', '/contact');
        expect(mocked.request).not.toHaveBeenCalled();
    });
    it('requires an explicit click and reports queued rather than delivered', async () => {
        mocked.request.mockResolvedValue({ ok: true, data: null, message: 'Verification request queued. Delivery may take time.' });
        render(<MailboxVerificationRequest available/>);
        expect(mocked.request).not.toHaveBeenCalled();
        expect(screen.getByText(/existing enabled email alerts may become eligible/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Request verification link' }));
        await waitFor(() => expect(mocked.request).toHaveBeenCalledExactlyOnceWith());
        expect(await screen.findByRole('status')).toHaveTextContent('Delivery may take time');
    });
});
describe('same-account private email link', () => {
    it('requires login without forwarding a capability or account information; page load never verifies', async () => {
        window.history.replaceState(null, '', '/verify-email#token=' + token);
        mocked.actor.mockResolvedValue(null);
        const view = render(await VerifyEmailPage());
        expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
        expect(screen.queryByRole('button', { name: 'Verify my email' })).not.toBeInTheDocument();
        expect(view.container.innerHTML).not.toContain(token);
        expect(mocked.verify).not.toHaveBeenCalled();
    });
    it('only posts the private fragment after explicit owner confirmation and clears it on success', async () => {
        window.history.replaceState(null, '', '/verify-email#token=' + token);
        mocked.actor.mockResolvedValue({ id: 'owner', email: 'student@example.invalid' });
        mocked.verify.mockResolvedValue({ ok: true, data: null, message: 'Email verified. Your sign-in and notification preferences have not changed.' });
        const view = render(await VerifyEmailPage());
        expect(screen.getByText('student@example.invalid')).toBeInTheDocument();
        expect(mocked.verify).not.toHaveBeenCalled();
        expect(view.container.innerHTML).not.toContain(token);
        fireEvent.click(screen.getByRole('button', { name: 'Verify my email' }));
        await waitFor(() => expect(mocked.verify).toHaveBeenCalledExactlyOnceWith(token));
        expect(await screen.findByRole('status')).toHaveTextContent('Email verified');
        expect(window.location.hash).toBe('');
        expect(screen.getByRole('link', { name: 'Return to profile' })).toHaveAttribute('href', '/dashboard/profile');
    });
    it('does not post a missing fragment or claim success for wrong-account/expired links', async () => {
        mocked.actor.mockResolvedValue({ id: 'owner', email: 'student@example.invalid' });
        mocked.verify.mockResolvedValue({ ok: false, code: 'VALIDATION', error: 'This link is invalid or not for your account.' });
        render(await VerifyEmailPage());
        fireEvent.click(screen.getByRole('button', { name: 'Verify my email' }));
        expect(screen.getByRole('alert')).toHaveTextContent('Open the complete link');
        expect(mocked.verify).not.toHaveBeenCalled();
        window.history.replaceState(null, '', '/verify-email#token=' + token);
        fireEvent.click(screen.getByRole('button', { name: 'Verify my email' }));
        await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('not for your account'));
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        expect(window.location.hash).toBe('#token=' + token);
    });
});
