// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MarkNotificationRead } from '@/components/dashboard/mark-notification-read';

const mock = vi.hoisted(() => vi.fn());
vi.mock('@/actions/notification-read.actions', () => ({ markMyNotificationReadAction: mock }));

describe('mark notification read control', () => {
    it('shows an actionable error and can retry without changing another row', async () => {
        mock.mockReset();
        mock.mockResolvedValueOnce({ ok: false, error: 'Try again later' }).mockResolvedValueOnce({ ok: true, data: null });
        render(<MarkNotificationRead id="0123456789abcdef01234567" title="Your booking" />);
        const button = screen.getByRole('button', { name: 'Mark Your booking as read' });
        fireEvent.click(button);
        expect(await screen.findByRole('alert')).toHaveTextContent('Try again later');
        fireEvent.click(button);
        expect(await screen.findByText('Read')).toBeDisabled();
        expect(mock).toHaveBeenNthCalledWith(1, '0123456789abcdef01234567');
        expect(mock).toHaveBeenNthCalledWith(2, '0123456789abcdef01234567');
    });
});
