// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfileForms } from '@/components/dashboard/profile-forms';

const mocks = vi.hoisted(() => ({ profile: vi.fn(), prefs: vi.fn(), exportData: vi.fn(), close: vi.fn() }));
vi.mock('@/actions/account.actions', () => ({
    updateProfileAction: mocks.profile,
    updateNotificationPreferencesAction: mocks.prefs,
    exportMyDataAction: mocks.exportData,
    deleteMyAccountAction: mocks.close,
}));
const preferences = { channels: ['email', 'in_app'] as const, examAlerts: true, admissionAlerts: true, savedCollegeUpdates: true, marketing: false };
function mount(canCloseAccount = true) {
    return render(<ProfileForms states={[]} defaults={{ name: 'Test Student', phone: '9876543210', stateId: '', cityId: '', currentQualification: '', gender: '', category: '' }}
        contact={{ email: 'student@example.test', emailVerified: true, phoneVerified: true }}
        preferences={{ ...preferences, channels: [...preferences.channels] }} canCloseAccount={canCloseAccount} />);
}
beforeEach(() => {
    vi.resetAllMocks();
    mocks.profile.mockResolvedValue({ ok: true, data: { id: 'id' }, message: 'Profile updated.' });
    mocks.prefs.mockResolvedValue({ ok: true, data: { id: 'id' } });
    mocks.close.mockResolvedValue({ ok: false, error: 'Closure unavailable' });
});

describe('profile forms', () => {
    it('saves an empty optional passing year and never submits email changes', async () => {
        mount();
        fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));
        await waitFor(() => expect(mocks.profile).toHaveBeenCalledTimes(1));
        expect(mocks.profile.mock.calls[0][0]).toMatchObject({ name: 'Test Student', phone: '9876543210' });
        expect(mocks.profile.mock.calls[0][0].passingYear).toBeUndefined();
        expect(mocks.profile.mock.calls[0][0]).not.toHaveProperty('email');
        expect(await screen.findByText('Profile updated.')).toHaveAttribute('role', 'status');
    });
    it('links invalid fields to errors and reports server rejection as an alert without dropping input', async () => {
        mount();
        const mobile = screen.getByLabelText('Mobile number (optional)');
        fireEvent.change(mobile, { target: { value: '123' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));
        const validation = await screen.findByText('Enter a valid 10-digit Indian mobile number');
        expect(mobile).toHaveAttribute('aria-invalid', 'true');
        expect(mobile.getAttribute('aria-describedby')).toBe(validation.id);
        expect(mocks.profile).not.toHaveBeenCalled();
        mocks.profile.mockResolvedValueOnce({ ok: false, error: 'Profile could not be saved' });
        fireEvent.change(mobile, { target: { value: '8765432109' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));
        expect(await screen.findByText('Profile could not be saved')).toHaveAttribute('role', 'alert');
        expect(mobile).toHaveValue('8765432109');
    });
    it('does not inherit verification after a successful phone change or revert', async () => {
        mount();
        expect(screen.getByText('Verified saved mobile number.')).toBeInTheDocument();
        const mobile = screen.getByLabelText('Mobile number (optional)');
        fireEvent.change(mobile, { target: { value: '8765432109' } });
        expect(screen.getByText(/Unsaved change/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));
        expect(await screen.findByText('Saved mobile number is not verified.')).toBeInTheDocument();
        fireEvent.change(mobile, { target: { value: '9876543210' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));
        await waitFor(() => expect(mocks.profile).toHaveBeenCalledTimes(2));
        expect(await screen.findByText('Saved mobile number is not verified.')).toBeInTheDocument();
    });
    it('allows explicit removal of previously saved state, city and passing year', async () => {
        const priorState = '507f1f77bcf86cd799439012';
        const priorCity = '507f1f77bcf86cd799439013';
        const revision = 'a'.repeat(64);
        mocks.profile.mockResolvedValue({ ok: true, data: { id: 'id', revision: 'b'.repeat(64) }, message: 'Profile updated.' });
        render(<ProfileForms states={[{ value: priorState, label: 'Recorded state' }]} defaults={{ name: 'Student', phone: '', stateId: priorState, cityId: priorCity, passingYear: 2028 }}
            contact={{ email: 'student@example.test', emailVerified: true, phoneVerified: false }} preferences={{ ...preferences, channels: [...preferences.channels] }}
            canCloseAccount profileRevision={revision} />);
        expect(screen.getByRole('button', { name: 'Remove saved city' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Remove saved city' }));
        expect(screen.getByText('Your saved city will be removed when you save.')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('State (optional)'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Passing year (optional)'), { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));
        await waitFor(() => expect(mocks.profile).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ stateId: '', cityId: '', passingYear: null, profileRevision: revision })));
        expect(await screen.findByText('Profile updated.')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Remove saved city' })).not.toBeInTheDocument();
    });

    it('permits no optional channels without cancelling requested services', async () => {
        mount();
        fireEvent.click(screen.getByRole('checkbox', { name: /Email/ }));
        fireEvent.click(screen.getByRole('checkbox', { name: /In-app notifications/ }));
        expect(screen.getByText(/No optional channels selected/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Save preferences' }));
        await waitFor(() => expect(mocks.prefs).toHaveBeenCalledWith({ ...preferences, channels: [] }));
    });
    it('shows closed access and truthful pending cleanup without leaving private settings active', async () => {
        mocks.close.mockResolvedValueOnce({ ok: true, data: { savedCleanupPending: true }, message: 'Your account has been closed. Saved-item cleanup is pending.' });
        mount();
        fireEvent.click(screen.getByRole('button', { name: 'Close my account' }));
        fireEvent.click(screen.getByRole('button', { name: 'Confirm closure' }));
        expect(await screen.findByRole('heading', { name: 'Your account is closed' })).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('completion is not yet confirmed');
        expect(screen.queryByText('student@example.test')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Save profile' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Confirm closure' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Return to home page' })).toBeInTheDocument();
    });
    it('excludes self-service closure for staff and requires explicit confirmation for students', async () => {
        const staff = mount(false);
        expect(screen.queryByRole('button', { name: 'Close my account' })).not.toBeInTheDocument();
        expect(screen.getByText(/Staff accounts must be closed/)).toBeInTheDocument();
        staff.unmount();
        mount(true);
        fireEvent.click(screen.getByRole('button', { name: 'Close my account' }));
        expect(mocks.close).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Keep account' }));
        expect(mocks.close).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Close my account' }));
        fireEvent.click(screen.getByRole('button', { name: 'Confirm closure' }));
        expect(await screen.findByText('Closure unavailable')).toHaveAttribute('role', 'alert');
    });
});
