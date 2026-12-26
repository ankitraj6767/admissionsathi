import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({
    find: vi.fn(), select: vi.fn(), sort: vi.fn(), limit: vi.fn(), maxTimeMS: vi.fn(), lean: vi.fn(), exec: vi.fn(), connect: vi.fn(),
    update: vi.fn(), result: vi.fn(),
}));
vi.mock('@/db/connect', () => ({ connectToDatabase: mock.connect }));
vi.mock('@/db/models/counselling.model', () => ({ CounsellingBooking: { find: mock.find, findOneAndUpdate: mock.update }, Counsellor: {} }));
import { listBookingsForUser, updateUpcomingBooking } from '@/db/repositories/counsellor.repository';

const owner = '507f1f77bcf86cd799439011', id = '507f1f77bcf86cd799439012';
const prior = new Date('2020-01-01'), updatedAt = new Date('2020-01-02'), future = new Date('2099-01-01');
beforeEach(() => {
    vi.resetAllMocks();
    mock.find.mockReturnValue({ select: mock.select });
    mock.select.mockReturnValue({ sort: mock.sort });
    mock.sort.mockReturnValue({ limit: mock.limit });
    mock.limit.mockReturnValue({ maxTimeMS: mock.maxTimeMS });
    mock.maxTimeMS.mockReturnValue({ lean: mock.lean });
    mock.lean.mockReturnValue({ exec: mock.exec }); mock.exec.mockResolvedValue([]);
    mock.update.mockReturnValue({ lean: () => ({ exec: mock.result }) }); mock.result.mockResolvedValue({ status: 'cancelled' });
});
describe('owner-only requested recovery CAS', () => {
    it.each([[prior, { $eq: prior }], [undefined, { $exists: false }], [null, { $type: 10 }]])('requires the exact prior request schedule and owner revision', async (date, condition) => {
        expect(await updateUpcomingBooking(id, date, owner, { status: 'cancelled' }, 'requested', undefined, { updatedAt })).toEqual({ status: 'cancelled' });
        expect(mock.update).toHaveBeenCalledExactlyOnceWith({
            _id: id, user: owner, status: { $in: ['requested', 'confirmed', 'rescheduled'], $eq: 'requested' },
            scheduledAt: condition, updatedAt: { $eq: updatedAt }, reservationRevision: { $exists: false },
        }, { $set: { status: 'cancelled' }, $unset: { reservationRevision: '', meetingLink: '' } }, { new: true });
    });
    it('denies old owner mutation without snapshot, past reserved sessions, and requested rows carrying a reservation', async () => {
        expect(await updateUpcomingBooking(id, future, owner, { status: 'cancelled' }, 'requested')).toBeNull();
        expect(await updateUpcomingBooking(id, prior, owner, { status: 'cancelled' }, 'confirmed', 'reservation', { updatedAt })).toBeNull();
        expect(await updateUpcomingBooking(id, future, owner, { status: 'cancelled' }, 'requested', 'reservation', { updatedAt })).toBeNull();
        expect(await updateUpcomingBooking(id, prior, undefined, { status: 'cancelled' }, 'requested')).toBeNull();
        expect(mock.update).not.toHaveBeenCalled();
    });
    it('keeps upcoming confirmed exact time/revision guard and reports a lost update', async () => {
        mock.result.mockResolvedValueOnce(null);
        expect(await updateUpcomingBooking(id, future, owner, { status: 'cancelled' }, 'confirmed', 'reservation', { updatedAt })).toBeNull();
        expect(mock.update.mock.calls[0][0]).toMatchObject({
            user: owner, status: { $eq: 'confirmed' }, scheduledAt: { $eq: future, $gt: expect.any(Date) },
            reservationRevision: 'reservation', updatedAt: { $eq: updatedAt },
        });
    });
    it('strictly loads exact owner display fields only and propagates unavailable reads', async () => {
        expect(await listBookingsForUser(owner, 100)).toEqual([]);
        expect(mock.find).toHaveBeenCalledExactlyOnceWith({ user: owner });
        expect(mock.select).toHaveBeenCalledExactlyOnceWith('_id reference type mode counsellorName scheduledAt durationMinutes preferredTimeLabel status meetingLink studentSummary reservationRevision updatedAt feedback.rating');
        expect(mock.limit).toHaveBeenCalledWith(50);
        mock.exec.mockRejectedValueOnce(new Error('outage'));
        await expect(listBookingsForUser(owner)).rejects.toThrow('outage');
        await expect(listBookingsForUser('invalid')).rejects.toThrow('unavailable');
    });
});
