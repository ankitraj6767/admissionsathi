import { beforeEach, describe, expect, it, vi } from 'vitest';
import { markMyNotificationReadAction } from '@/actions/notification-read.actions';

const mocks = vi.hoisted(() => ({ actor: vi.fn(), mark: vi.fn(), revalidate: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requireActor: mocks.actor }));
vi.mock('@/services/notification.service', () => ({ markNotificationRead: mocks.mark }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidate }));

beforeEach(() => {
    vi.resetAllMocks();
    mocks.actor.mockResolvedValue({ id: 'live-owner' });
});

describe('mark notification read', () => {
    it('uses only the live actor and safe ObjectId, and returns no existence details', async () => {
        const rowId = '0123456789abcdef01234567';
        const result = await markMyNotificationReadAction(rowId);
        expect(mocks.mark).toHaveBeenCalledExactlyOnceWith('live-owner', rowId);
        expect(mocks.revalidate).toHaveBeenCalledWith('/dashboard/notifications');
        expect(result).toEqual({ ok: true, data: null, message: undefined });
    });

    it.each([null, 'bad', { userId: 'other', id: '0123456789abcdef01234567' }])('rejects invalid input %j before a write', async (value) => {
        const result = await markMyNotificationReadAction(value);
        expect(result).toMatchObject({ ok: false, code: 'VALIDATION' });
        expect(mocks.mark).not.toHaveBeenCalled();
    });
});
