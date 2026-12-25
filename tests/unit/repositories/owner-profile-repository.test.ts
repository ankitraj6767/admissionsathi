import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ find: vi.fn(), update: vi.fn(), state: vi.fn(), city: vi.fn(), max: vi.fn(), lean: vi.fn(), exec: vi.fn(), connect: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: mock.connect }));
vi.mock('@/db/models/user.model', () => ({ User: { findOne: mock.find, updateOne: mock.update } }));
vi.mock('@/db/models/geo.model', () => ({ State: { exists: mock.state }, City: { exists: mock.city } }));
import { readOwnerProfile, updateOwnerProfile, activeProfileCity, activeProfileState, type OwnerProfileRecord } from '@/db/repositories/owner-profile.repository';

const owner = '507f1f77bcf86cd799439011';
const previous = { name: 'Student', phone: '9876543210', profile: { passingYear: 2028 } } as OwnerProfileRecord;

beforeEach(() => {
    vi.resetAllMocks();
    mock.find.mockReturnValue({ maxTimeMS: mock.max });
    mock.state.mockReturnValue({ maxTimeMS: vi.fn(() => ({ exec: mock.exec })) });
    mock.city.mockReturnValue({ maxTimeMS: vi.fn(() => ({ exec: mock.exec })) });
    mock.max.mockReturnValue({ lean: mock.lean });
    mock.lean.mockReturnValue({ exec: mock.exec });
    mock.update.mockReturnValue({ exec: mock.exec });
});

describe('strict owner profile repository', () => {
    it('reads the exact active nonclosed actor with a positive safe projection', async () => {
        mock.exec.mockResolvedValue(previous);
        expect(await readOwnerProfile(owner)).toBe(previous);
        expect(mock.find).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
            _id: owner, status: 'active', isDeleted: { $ne: true }, selfClosedAt: null, $expr: expect.anything(),
        }), {
            _id: 0, name: 1, phone: 1, phoneVerified: 1, email: 1, emailVerified: 1,
            'profile.state': 1, 'profile.city': 1, 'profile.currentQualification': 1,
            'profile.passingYear': 1, 'profile.gender': 1, 'profile.category': 1,
            notificationPreferences: 1, 'consent.marketingOptIn': 1,
        });
    });

    it('same atomic CAS updates profile and clears contact verification but refuses stale/closed owner rows', async () => {
        mock.exec.mockResolvedValue({ matchedCount: 0 });
        expect(await updateOwnerProfile(owner, previous, { phoneVerified: null }, { phone: 1, 'profile.passingYear': 1 })).toBe(false);
        expect(mock.update).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
            _id: owner, status: 'active', selfClosedAt: null, $expr: expect.anything(),
            name: 'Student', phone: '9876543210', 'profile.passingYear': 2028, 'profile.city': null, 'profile.state': null,
        }), { $set: { phoneVerified: null, updatedBy: owner }, $unset: { phone: 1, 'profile.passingYear': 1 } }, { runValidators: true });
        expect(mock.find).not.toHaveBeenCalled();
    });

    it('verifies active exact state and city membership by ID', async () => {
        mock.exec.mockResolvedValue({});
        expect(await activeProfileState('state-id')).toBe(true);
        expect(await activeProfileCity('city-id', 'state-id')).toBe(true);
        expect(mock.state).toHaveBeenCalledWith({ _id: 'state-id', status: 'active', isDeleted: { $ne: true } });
        expect(mock.city).toHaveBeenCalledWith({ _id: 'city-id', state: 'state-id', status: 'active', isDeleted: { $ne: true } });
    });

    it('never exposes underlying private database exception text', async () => {
        mock.exec.mockRejectedValue(new Error('private-value'));
        await expect(readOwnerProfile(owner)).rejects.toThrow('Current account profile could not be loaded.');
        await expect(updateOwnerProfile(owner, previous, {}, {})).rejects.toThrow('Profile change could not be confirmed.');
    });
});
