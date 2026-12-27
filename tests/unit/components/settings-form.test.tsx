// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const actionMocks = vi.hoisted(() => ({
    updateSettingsAction: vi.fn(),
}));
const navigationMocks = vi.hoisted(() => ({
    refresh: vi.fn(),
}));

vi.mock('@/actions/admin/settings.actions', () => ({
    updateSettingsAction: actionMocks.updateSettingsAction,
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({ refresh: navigationMocks.refresh }),
}));

import { SettingsForm, type SettingRow } from '@/components/admin/settings-form';

const settings: SettingRow[] = [
    {
        key: 'contact.phone',
        group: 'contact',
        label: 'Support phone',
        valueType: 'string',
        value: '+91 91555 55555',
        isSecret: false,
    },
    {
        key: 'features.newsletterEnabled',
        group: 'features',
        label: 'Enable newsletter',
        valueType: 'boolean',
        value: true,
        isSecret: false,
    },
    {
        key: 'integrations.privateToken',
        group: 'integrations',
        label: 'Private token',
        valueType: 'string',
        value: null,
        isSecret: true,
    },
];

describe('SettingsForm', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        actionMocks.updateSettingsAction.mockResolvedValue({
            ok: true,
            data: { updated: 2 },
            message: '2 setting(s) saved.',
        });
    });

    it('submits edited dotted settings as canonical flat keys', async () => {
        render(<SettingsForm settings={settings} />);

        fireEvent.change(screen.getByRole('textbox', { name: 'Support phone' }), {
            target: { value: '+91 90000 00000' },
        });
        fireEvent.click(screen.getByRole('checkbox', { name: 'Enable newsletter' }));
        fireEvent.click(screen.getByRole('button', { name: 'Save changed settings' }));

        await waitFor(() => expect(actionMocks.updateSettingsAction).toHaveBeenCalledTimes(1));
        expect(actionMocks.updateSettingsAction).toHaveBeenCalledWith({
            values: {
                'contact.phone': '+91 90000 00000',
                'features.newsletterEnabled': false,
            },
        });
        expect(await screen.findByRole('status')).toHaveTextContent('2 setting(s) saved.');
        expect(navigationMocks.refresh).toHaveBeenCalledTimes(1);
    });

    it('never includes secret fields in the mutation payload', async () => {
        render(<SettingsForm settings={settings} />);

        expect(screen.getByRole('textbox', { name: 'Private token' })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'Save changed settings' }));

        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('No settings changed.'));
        expect(actionMocks.updateSettingsAction).not.toHaveBeenCalled();
    });
    it('does not overwrite other admin changes when a stale tab edits one field', async () => {
        const staleTab = [...settings];
        const { rerender } = render(<SettingsForm settings={staleTab} />);
        fireEvent.change(screen.getByRole('textbox', { name: 'Support phone' }), { target: { value: '+91 90000 00000' } });
        // Another admin saved newsletter=false; stale tab still has the old
        // default true. Only the actually dirty phone field may be submitted.
        fireEvent.click(screen.getByRole('button', { name: 'Save changed settings' }));
        await waitFor(() => expect(actionMocks.updateSettingsAction).toHaveBeenCalledExactlyOnceWith({ values: { 'contact.phone': '+91 90000 00000' } }));
        await screen.findByRole('status');
        rerender(<SettingsForm settings={[{ ...settings[1], value: false }, { ...settings[0], value: '+91 90000 00000' }, settings[2]]} />);
        await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Enable newsletter' })).not.toBeChecked());
        fireEvent.click(screen.getByRole('button', { name: 'Save changed settings' }));
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('No settings changed.'));
        expect(actionMocks.updateSettingsAction).toHaveBeenCalledTimes(1);
    });

    it('retains a dirty field across reordered server refresh and submits it under its stable exact key', async () => {
        const { rerender } = render(<SettingsForm settings={settings} />);
        fireEvent.change(screen.getByRole('textbox', { name: 'Support phone' }), { target: { value: '+91 90000 00000' } });
        rerender(<SettingsForm settings={[{ ...settings[1], value: false }, settings[0], settings[2]]} />);
        await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Enable newsletter' })).not.toBeChecked());
        expect(screen.getByRole('textbox', { name: 'Support phone' })).toHaveValue('+91 90000 00000');
        fireEvent.click(screen.getByRole('button', { name: 'Save changed settings' }));
        await waitFor(() => expect(actionMocks.updateSettingsAction).toHaveBeenCalledExactlyOnceWith({ values: { 'contact.phone': '+91 90000 00000' } }));
    });

});
