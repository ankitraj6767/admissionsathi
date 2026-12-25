import { describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { User } from '@/db/models/user.model';
import { CounsellingBooking } from '@/db/models/counselling.model';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { listResourceDocs, getResourceDoc } from '@/services/admin/crud.service';

describe('Mongoose positive admin view projections', () => {
    it('does not return hidden account, recovery, consent or private profile fields', async () => {
        const id = new Types.ObjectId();
        await User.collection.insertOne({ _id: id, name: 'Fixture', email: 'fixture@example.invalid', phone: '9876500000', roles: ['student'], status: 'active', profile: { dateOfBirth: 'fixture-private' }, credentialVersion: 9, adminAccessRevision: 5, passwordHash: 'fixture-secret-hash', passwordReset: { tokenHash: 'fixture-secret-reset' }, emailVerification: { tokenHash: 'fixture-secret-verification' }, consent: { ipHash: 'fixture-secret-ip' } });
        const list = await listResourceDocs(ADMIN_RESOURCES.users, {});
        const row = list.items.find(row => row._id === String(id));
        expect(row).toMatchObject({ name: 'Fixture', email: 'fixture@example.invalid', roles: ['student'] });
        expect(row).not.toHaveProperty('phone');
        const detail = await getResourceDoc(ADMIN_RESOURCES.users, String(id));
        expect(detail).toMatchObject({ phone: '9876500000' });
        expect(JSON.stringify([row, detail])).not.toMatch(/fixture-private|fixture-secret|credentialVersion|adminAccessRevision/);
    });
    it('does not return meeting credentials or private booking fields on a bulk listing', async () => {
        const id = new Types.ObjectId();
        await CounsellingBooking.collection.insertOne({ _id: id, reference: 'BK261200001', studentName: 'Fixture', type: 'career', status: 'confirmed', email: 'fixture-private-email', phone: 'fixture-private-phone', meetingLink: 'https://meet.example.org/?pwd=fixture-private-secret', internalNotes: 'fixture-private-note', reservationRevision: 'fixture-private-revision' });
        const row = (await listResourceDocs(ADMIN_RESOURCES.counselling, {})).items.find(row => row._id === String(id));
        expect(row).toMatchObject({ reference: 'BK261200001', studentName: 'Fixture' });
        expect(JSON.stringify(row)).not.toContain('fixture-private');
        const detail = await getResourceDoc(ADMIN_RESOURCES.counselling, String(id));
        expect(detail).toMatchObject({ meetingLink: 'https://meet.example.org/?pwd=fixture-private-secret' });
        expect(detail).not.toHaveProperty('reservationRevision');
    });
});
