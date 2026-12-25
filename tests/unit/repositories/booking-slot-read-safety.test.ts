import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({ find: vi.fn(), select: vi.fn(), sort: vi.fn(), limit: vi.fn(), maxTimeMS: vi.fn(), lean: vi.fn(), exec: vi.fn(), connect: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: mock.connect }));
vi.mock('@/db/models/counselling.model', () => ({ CounsellingBooking: { find: mock.find } }));
import { bookedSlotsInRange } from '@/db/repositories/counsellor.repository';

beforeEach(() => {
    vi.resetAllMocks();
    mock.find.mockReturnValue({ select: mock.select });
    mock.select.mockReturnValue({ sort: mock.sort });
    mock.sort.mockReturnValue({ limit: mock.limit });
    mock.limit.mockReturnValue({ maxTimeMS: mock.maxTimeMS });
    mock.maxTimeMS.mockReturnValue({ lean: mock.lean });
    mock.lean.mockReturnValue({ exec: mock.exec });
    mock.exec.mockResolvedValue([]);
});

describe('recorded reservation read', () => {
    it('uses only actual reserving states and a bounded previous-overlap range without student data', async () => {
        const start = new Date('2030-01-01T18:30:00Z'), end = new Date('2030-01-08T18:30:00Z');
        expect(await bookedSlotsInRange('owner-counsellor', start, end)).toEqual([]);
        expect(mock.find).toHaveBeenCalledExactlyOnceWith({
            counsellor: 'owner-counsellor', scheduledAt: { $gte: new Date('2030-01-01T14:30:00Z'), $lt: end },
            status: { $in: ['confirmed', 'rescheduled'] },
        });
        expect(mock.select).toHaveBeenCalledExactlyOnceWith({ _id: 0, scheduledAt: 1, durationMinutes: 1 });
        expect(mock.limit).toHaveBeenCalledWith(1601);
        expect(mock.maxTimeMS).toHaveBeenCalledWith(4000);
    });
    it('does not return partial reservations after the bounded read cap', async () => {
        mock.exec.mockResolvedValue(Array.from({ length: 1601 }, () => ({})));
        await expect(bookedSlotsInRange('counsellor', new Date(), new Date())).rejects.toThrow(/bound/i);
    });
});
