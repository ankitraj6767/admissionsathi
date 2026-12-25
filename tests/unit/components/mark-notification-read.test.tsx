// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MarkNotificationRead } from '@/components/dashboard/mark-notification-read';

const mock = vi.hoisted(() => vi.fn());
vi.mock('@/actions/notification-read.actions', () => ({ markMyNotificationReadAction: mock }));

describe('mark notification read control', () => {
    it('shows an actionable error and can retry without changing another row', async () => {
        mock.mockReset();
        mock.mockResolvedValueOnce({ ok: false, error: 'Try again later' }).mockResolvedValueOnce({ ok: true, data: null });
        render(<><MarkNotificationRead id="0123456789abcdef01234567" title="Your booking" /><MarkNotificationRead id="0123456789abcdef01234568" title="Another alert" /></>);
        const button = screen.getByRole('button', { name: 'Mark Your booking as read' });
        const other = screen.getByRole('button', { name: 'Mark Another alert as read' });
        await act(async () => { fireEvent.click(button); });
        expect(screen.getByRole('alert')).toHaveTextContent('Try again later');
        // The error can render before React clears transition pending. Retry
        // only once the actual button is enabled, as a student would.
        await waitFor(() => expect(button).toBeEnabled(), { timeout: 5000 });
        await act(async () => { fireEvent.click(button); });
        await waitFor(() => expect(button).toHaveTextContent('Read'), { timeout: 5000 });
        expect(button).toBeDisabled();
        expect(other).toHaveTextContent('Mark as read');
        expect(other).toBeEnabled();
        expect(mock).toHaveBeenCalledTimes(2);
        expect(mock).toHaveBeenNthCalledWith(1, '0123456789abcdef01234567');
        expect(mock).toHaveBeenNthCalledWith(2, '0123456789abcdef01234567');
    }, 15_000);
});
