// @vitest-environment jsdom
import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocked = vi.hoisted(() => ({ actor: vi.fn(), profile: vi.fn(), states: vi.fn(), refresh: vi.fn(), ready: vi.fn(), request: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requireAuthPage: mocked.actor }));
vi.mock('@/services/account.service', () => ({ getProfileScreenData: mocked.profile }));
vi.mock('@/db/repositories/geo.repository', () => ({ listStates: mocked.states }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocked.refresh }) }));
vi.mock('@/services/mailbox-verification.service', () => ({ mailboxVerificationProviderReady: mocked.ready }));
vi.mock('@/actions/mailbox-verification.actions', () => ({ requestMailboxVerificationAction: mocked.request }));
vi.mock('@/components/dashboard/profile-forms', () => ({ ProfileForms: () => <div>Existing profile forms</div> }));
import ProfilePage from '@/app/(public)/dashboard/profile/page';

beforeEach(() => {
    vi.resetAllMocks();
    mocked.actor.mockResolvedValue({ id: 'owner', email: 'student@example.invalid', name: 'Student', roles: ['student'] });
    mocked.profile.mockResolvedValue({ name: 'Student', email: 'student@example.invalid', emailVerified: false, phoneVerified: false, preferences: {} });
    mocked.states.mockResolvedValue([]);
    mocked.ready.mockReturnValue(true);
});
afterEach(cleanup);

describe('profile verification entry', () => {
    it('adds explicit owner verification without altering existing profile forms or auto sending', async () => {
        render(await ProfilePage());
        expect(screen.getByRole('button', { name: 'Request verification link' })).toBeInTheDocument();
        expect(screen.getByText('Existing profile forms')).toBeInTheDocument();
        expect(mocked.profile).toHaveBeenCalledExactlyOnceWith('owner');
        expect(mocked.request).not.toHaveBeenCalled();
    });
    it('does not invite already verified accounts to submit another request', async () => {
        mocked.profile.mockResolvedValue({ name: 'Student', email: 'student@example.invalid', emailVerified: true, phoneVerified: false, preferences: {} });
        render(await ProfilePage());
        expect(screen.queryByRole('button', { name: 'Request verification link' })).not.toBeInTheDocument();
        expect(screen.getByText('Existing profile forms')).toBeInTheDocument();
        expect(mocked.ready).not.toHaveBeenCalled();
    });
    it('keeps provider-off verification honest, without hiding a healthy account profile', async () => {
        mocked.ready.mockReturnValue(false);
        render(await ProfilePage());
        expect(screen.getByText(/Email verification delivery is currently unavailable/)).toBeInTheDocument();
        expect(screen.getByText('Existing profile forms')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Request verification link' })).not.toBeInTheDocument();
        expect(mocked.request).not.toHaveBeenCalled();
    });
    it('shows honest unavailable state if recipient/contact read does not match current owner', async () => {
        mocked.profile.mockResolvedValue({ name: 'Student', email: 'other@example.invalid', emailVerified: false, phoneVerified: false, preferences: {} });
        render(await ProfilePage());
        expect(screen.getByRole('heading', { name: 'Could not load your account profile' })).toBeInTheDocument();
        expect(screen.queryByText('Existing profile forms')).not.toBeInTheDocument();
        expect(mocked.ready).not.toHaveBeenCalled();
        expect(screen.queryByRole('button', { name: 'Request verification link' })).not.toBeInTheDocument();
        expect(mocked.request).not.toHaveBeenCalled();
    });
});
