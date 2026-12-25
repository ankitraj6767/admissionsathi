import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
const mock = vi.hoisted(() => ({ read: vi.fn(), update: vi.fn(), state: vi.fn(), city: vi.fn() }));
vi.mock('@/db/repositories/owner-profile.repository', () => ({
    readOwnerProfile: mock.read, updateOwnerProfile: mock.update, activeProfileState: mock.state, activeProfileCity: mock.city,
}));
vi.mock('@/db/repositories/user.repository', () => ({ updateUser: vi.fn(), anonymiseUser: vi.fn() }));
vi.mock('@/services/account-export.service', () => ({ buildAccountExport: vi.fn() }));
vi.mock('@/services/saved.service', () => ({ purgeSavedItems: vi.fn() }));
import { getProfileScreenData, saveProfile } from '@/services/account.service';
import { ownerProfileRevision } from '@/lib/owner-profile-revision';
import { updateProfileSchema } from '@/schemas/auth.schema';

const owner = '507f1f77bcf86cd799439011';
const state = '507f1f77bcf86cd799439012', city = '507f1f77bcf86cd799439013', otherState = '507f1f77bcf86cd799439014';
const fixture = () => ({
    name: 'Student', email: 'student@example.test', emailVerified: new Date(),
    phone: '9876543210', phoneVerified: new Date(),
    profile: { state: new Types.ObjectId(state), city: new Types.ObjectId(city), passingYear: 2028, gender: 'Female', category: 'General', currentQualification: 'Class 12', interestedCourses: [], interestedExams: [] },
    notificationPreferences: { channels: ['email'], examAlerts: true, admissionAlerts: false, savedCollegeUpdates: false, marketing: true },
    consent: { marketingOptIn: false, termsAccepted: true },
});

beforeEach(() => {
    vi.resetAllMocks();
    mock.read.mockResolvedValue(fixture());
    mock.update.mockResolvedValue(true);
    mock.state.mockResolvedValue(true);
    mock.city.mockResolvedValue(true);
});

describe('profile owner privacy-preserving edit', () => {
    it('returns only actual recorded current preferences/contacts and rejects failed account read', async () => {
        expect(await getProfileScreenData(owner)).toMatchObject({
            name: 'Student', emailVerified: true, phoneVerified: true, revision: expect.stringMatching(/^[a-f0-9]{64}$/),
            preferences: { marketing: false, admissionAlerts: false, channels: ['email'] },
        });
        mock.read.mockResolvedValueOnce(null);
        await expect(getProfileScreenData(owner)).rejects.toThrow(/unavailable/);
    });

    it('omits unchanged optional fields rather than clearing them, and avoids redundant writes', async () => {
        const previous = fixture();
        mock.read.mockResolvedValue(previous);
        expect(await saveProfile(owner, { name: 'Student', profileRevision: ownerProfileRevision(previous) as string })).toBe(ownerProfileRevision(previous));
        expect(mock.update).not.toHaveBeenCalled();
        expect(mock.state).not.toHaveBeenCalled();
        expect(mock.city).not.toHaveBeenCalled();
    });

    it('explicitly unsets personal geography/year/category/phone and invalidates phone proof in one mutation', async () => {
        await saveProfile(owner, { name: 'Student', stateId: '', passingYear: null, category: '', phone: '' });
        expect(mock.update).toHaveBeenCalledExactlyOnceWith(owner, expect.anything(), { phoneVerified: null }, {
            'profile.state': 1, 'profile.city': 1, 'profile.passingYear': 1, 'profile.category': 1, phone: 1,
        });
    });

    it('validates changed geography; state changes clear prior city unless a valid new city is provided', async () => {
        await saveProfile(owner, { name: 'Student', stateId: otherState });
        expect(mock.state).toHaveBeenCalledWith(otherState);
        expect(mock.update).toHaveBeenCalledWith(owner, expect.anything(), { 'profile.state': new Types.ObjectId(otherState) }, { 'profile.city': 1 });
        mock.update.mockClear();
        mock.city.mockResolvedValueOnce(false);
        await expect(saveProfile(owner, { name: 'Student', stateId: otherState, cityId: city })).rejects.toThrow(/city belonging/);
        expect(mock.city).toHaveBeenCalledWith(city, otherState);
        expect(mock.update).not.toHaveBeenCalled();
        mock.state.mockResolvedValueOnce(false);
        await expect(saveProfile(owner, { name: 'Student', stateId: otherState })).rejects.toThrow(/state is not currently available/);
        expect(mock.update).not.toHaveBeenCalled();
    });

    it('rejects stale submitted revision and concurrent owner mutation without false success', async () => {
        await expect(saveProfile(owner, { name: 'Edit', profileRevision: 'a'.repeat(64) })).rejects.toThrow(/changed elsewhere/);
        expect(mock.update).not.toHaveBeenCalled();
        mock.update.mockResolvedValueOnce(false);
        await expect(saveProfile(owner, { name: 'Edit' })).rejects.toThrow(/changed elsewhere/);
    });

    it('accepts only valid geography IDs and explicit nullable year', () => {
        expect(updateProfileSchema.safeParse({ name: 'Student', stateId: 'not-an-objectid', passingYear: null }).success).toBe(false);
        expect(updateProfileSchema.parse({ name: 'Student', stateId: '', passingYear: null })).toMatchObject({ stateId: '', passingYear: null });
        expect(updateProfileSchema.parse({ name: 'Student', passingYear: '2028' }).passingYear).toBe(2028);
        expect(updateProfileSchema.safeParse({ name: 'Student', passingYear: false }).success).toBe(false);
    });
});
