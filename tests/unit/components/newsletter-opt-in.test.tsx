// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocked = vi.hoisted(() => ({ request: vi.fn(), preference: vi.fn() }));
vi.mock('@/actions/newsletter.actions', () => ({ requestNewsletterOptInAction: mocked.request, updateNewsletterPreferenceAction: mocked.preference }));
import { NewsletterForm } from '@/components/forms/newsletter-form';
import { NewsletterLinkForm } from '@/components/forms/newsletter-link-form';

beforeEach(() => {
    vi.resetAllMocks();
    window.history.replaceState(null, '', '/newsletter/confirm');
});
describe('newsletter controls', () => {
    it('does not collect addresses when provider or feature is unavailable', () => {
        render(<NewsletterForm available={false} />);
        expect(screen.getByText(/currently paused/)).toBeInTheDocument();
        expect(screen.queryByRole('textbox', { name: 'Email address' })).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Request email opt-out' })).toHaveAttribute('href', '/contact');
    });
    it('requires explicit opt-in before enabling the request button', async () => {
        mocked.request.mockResolvedValue({ ok: true, message: 'Confirmation may be delayed.', data: null });
        render(<NewsletterForm available />);
        const button = screen.getByRole('button', { name: 'Request confirmation email' });
        expect(button).toBeDisabled();
        fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'student@example.invalid' } });
        fireEvent.click(screen.getByRole('checkbox'));
        expect(button).not.toBeDisabled();
        fireEvent.click(button);
        await waitFor(() => expect(mocked.request).toHaveBeenCalledWith({ email: 'student@example.invalid', consent: true }));
        expect(await screen.findByRole('status')).toHaveTextContent('Confirmation may be delayed.');
    });
    it('does not post or expose a capability on page load; only explicit click posts and clears fragment', async () => {
        const token = 'x'.repeat(43);
        window.history.replaceState(null, '', '/newsletter/confirm#token=' + token);
        mocked.preference.mockResolvedValue({ ok: true, data: null, message: 'If your link was valid, preference updated.' });
        const view = render(<NewsletterLinkForm purpose="confirm" />);
        expect(mocked.preference).not.toHaveBeenCalled();
        expect(view.container.innerHTML).not.toContain(token);
        fireEvent.click(screen.getByRole('button', { name: 'Confirm email subscription' }));
        await waitFor(() => expect(mocked.preference).toHaveBeenCalledWith({ purpose: 'confirm', token }));
        await waitFor(() => expect(window.location.hash).toBe(''));
    });
    it('never asks for a guest email to unsubscribe and does not mutate a missing token', async () => {
        render(<NewsletterLinkForm purpose="unsubscribe" />);
        fireEvent.click(screen.getByRole('button', { name: 'Opt out of email subscription' }));
        expect(screen.getByRole('alert')).toHaveTextContent('Open the full link');
        expect(mocked.preference).not.toHaveBeenCalled();
        expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });
});
