// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ update: vi.fn() }));
vi.mock('@/actions/account.actions', () => ({
    updateNotificationPreferencesAction: mock.update, updateProfileAction: vi.fn(), exportMyDataAction: vi.fn(), deleteMyAccountAction: vi.fn(),
}));
import { ProfileForms } from '@/components/dashboard/profile-forms';

const prefs = { channels: ['email' as const], examAlerts: false, admissionAlerts: false, savedCollegeUpdates: false, marketing: false };

describe('notification preference revision UI', () => {
    it('sends current preference revision, advances it after actual save and keeps user choices after stale rejection', async () => {
        mock.update.mockResolvedValueOnce({ ok: true, data: { id: 'owner', preferencesRevision: 'b'.repeat(64) }, message: 'Notification preferences saved.' })
            .mockResolvedValueOnce({ ok: false, code: 'STALE', error: 'Preferences changed. Reload your profile before saving.' });
        render(<ProfileForms states={[]} defaults={{ name: 'Student' }} preferences={prefs} contact={{ email: 'student@example.test', emailVerified: true, phoneVerified: false }}
            canCloseAccount preferencesRevision={'a'.repeat(64)} />);
        fireEvent.click(screen.getByRole('checkbox', { name: /Exam dates and registration/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Save preferences' }));
        expect(await screen.findByText('Notification preferences saved.')).toBeInTheDocument();
        expect(mock.update).toHaveBeenNthCalledWith(1, { ...prefs, examAlerts: true, preferencesRevision: 'a'.repeat(64) });
        fireEvent.click(screen.getByRole('checkbox', { name: /Offers and product updates/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Save preferences' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Reload your profile before saving');
        expect(mock.update).toHaveBeenNthCalledWith(2, { ...prefs, examAlerts: true, marketing: true, preferencesRevision: 'b'.repeat(64) });
        expect(screen.getByRole('checkbox', { name: /Offers and product updates/ })).toBeChecked();
        await waitFor(() => expect(screen.getByRole('button', { name: 'Save preferences' })).toBeEnabled());
    });
});
