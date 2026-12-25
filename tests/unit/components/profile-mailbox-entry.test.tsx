// @vitest-environment jsdom
import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocked = vi.hoisted(() => ({ actor: vi.fn(), profile: vi.fn(), states: vi.fn(), contact: vi.fn(), ready: vi.fn(), request: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requireAuthPage: mocked.actor }));
vi.mock('@/services/account.service', () => ({ getProfileScreenData: mocked.profile }));
vi.mock('@/db/repositories/geo.repository', () => ({ listStates: mocked.states }));
vi.mock('@/db/repositories/user.repository', () => ({ findUserContact: mocked.contact }));
vi.mock('@/services/mailbox-verification.service', () => ({ mailboxVerificationProviderReady: mocked.ready }));
vi.mock('@/actions/mailbox-verification.actions', () => ({ requestMailboxVerificationAction: mocked.request }));
vi.mock('@/components/dashboard/profile-forms', () => ({ ProfileForms: () => <div>Existing profile forms</div> }));
import ProfilePage from '@/app/(public)/dashboard/profile/page';

beforeEach(() => {
    vi.resetAllMocks();
    mocked.actor.mockResolvedValue({ id: 'owner', email: 'student@example.invalid', name: 'Student', roles: ['student'] });
    mocked.profile.mockResolvedValue({ name: 'Student', preferences: {} });
    mocked.states.mockResolvedValue([]);
    mocked.contact.mockResolvedValue({ email: 'student@example.invalid', emailVerified: null });
    mocked.ready.mockReturnValue(true);
});
afterEach(cleanup);

describe('profile verification entry', () => {
    it('adds explicit owner verification without altering existing profile forms or auto sending', async () => {
        render(await ProfilePage());
        expect(screen.getByRole('button', { name: 'Request verification link' })).toBeInTheDocument();
        expect(screen.getByText('Existing profile forms')).toBeInTheDocument();
        expect(mocked.contact).toHaveBeenCalledExactlyOnceWith('owner');
        expect(mocked.request).not.toHaveBeenCalled();
    });
    it('does not invite already verified accounts to submit another request', async () => {
        mocked.contact.mockResolvedValue({ email: 'student@example.invalid', emailVerified: new Date() });
        render(await ProfilePage());
        expect(screen.queryByRole('button', { name: 'Request verification link' })).not.toBeInTheDocument();
        expect(screen.getByText('Existing profile forms')).toBeInTheDocument();
        expect(mocked.ready).not.toHaveBeenCalled();
    });
    it('shows honest unavailable state if recipient/contact read does not match current owner', async () => {
        mocked.contact.mockResolvedValue({ email: 'other@example.invalid', emailVerified: null });
        render(await ProfilePage());
        expect(screen.getByText(/Email verification delivery is currently unavailable/)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Request verification link' })).not.toBeInTheDocument();
        expect(mocked.request).not.toHaveBeenCalled();
    });
});
