import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReadinessLiveCollege, ReadinessSavedCollege } from '@/db/repositories/application-readiness.repository';

const mocks = vi.hoisted(() => ({ read: vi.fn(), save: vi.fn(), reload: vi.fn(), actor: vi.fn(), limit: vi.fn() }));
vi.mock('@/db/repositories/application-readiness.repository', () => ({
    readSavedReadinessPage: mocks.read, saveOwnedReadinessNote: mocks.save, readOwnedReadinessNote: mocks.reload,
}));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: mocks.limit }));
vi.mock('@/lib/auth/session', () => ({ getCurrentActor: mocks.actor }));

import { getApplicationReadiness, presentReadinessCollege } from '@/services/application-readiness.service';
import { institutionAdmissionNotices } from '@/lib/institution-admission-notices';
import { readinessNoteRevision } from '@/lib/readiness-note';
import { reloadReadinessNoteAction, saveReadinessNoteAction } from '@/actions/application-readiness.actions';

const entityId = new Types.ObjectId();
const saved: ReadinessSavedCollege = { _id: new Types.ObjectId(), entityId, entityName: 'Old saved label', note: '  Previous note  ' };
const college: ReadinessLiveCollege = {
    _id: entityId, name: 'National Law University', slug: 'national-law-university-delhi-current',
    cityName: 'New Delhi', stateName: 'Delhi', ownership: 'Government', status: 'published', isDeleted: false,
    contact: { website: 'https://nludelhi.ac.in/' },
    dataSourceNote: 'Source (IR-L-U-0111): https://www.nirfindia.org/Rankings/2025/LawRanking.html. Identity reviewed.',
    currentProgrammes: [{ _id: new Types.ObjectId(), courseName: 'Editor-managed current programme', provenance: { admissionsUrl: 'https://nludelhi.ac.in/admissions' } }],
};
const now = new Date('2026-12-27T12:00:00Z');

beforeEach(() => { vi.resetAllMocks(); });

describe('saved college evidence scope', () => {
    it('uses current ID and current slug, exact issuer source programme/date scope, and live catalogue names separately', () => {
        const result = presentReadinessCollege(saved, college, '2026-12-28');
        expect(result.available).toBe(true);
        if (!result.available) throw new Error('Expected current public college');
        expect(result.label).toBe(college.name);
        expect(result.slug).toBe(college.slug);
        expect(result.programmes).toEqual([{ id: String(college.currentProgrammes[0]._id), name: 'Editor-managed current programme', level: undefined, sourceUrl: 'https://nludelhi.ac.in/admissions' }]);
        expect(result.notices.map(notice => notice.id)).toEqual(institutionAdmissionNotices.filter(row => row.sourceId === 'IR-L-U-0111').map(row => row.id));
        const llm = result.notices.find(notice => notice.id === 'nlud-llm-counselling')!;
        expect(llm.milestones[0]).toMatchObject({ timingLabel: '28 Dec 2026 at 11:00 (time as stated; zone not specified)', period: 'current-day' });
        expect(llm.limitation).toContain('inconsistent dates');
        expect(llm.sourceUrl).toContain('nationallawuniversitydelhi.in');
        expect(result).not.toHaveProperty('dataSourceNote');
        expect(result).not.toHaveProperty('admissionOpen');
        expect(result.note).toBe('  Previous note  ');
        expect(result.calendarChoices.length).toBeGreaterThan(0);
        const exported = JSON.stringify(result.calendarChoices);
        expect(exported).not.toContain(String(saved._id));
        expect(exported).not.toContain(String(saved.entityId));
        expect(exported).not.toContain('Previous note');
        expect(result.calendarChoices.every(choice => choice.institution === 'National Law University')).toBe(true);
    });
    it('fails closed for missing, archived, deleted, wrong-ID or malformed current slug records', () => {
        for (const candidate of [
            undefined, { ...college, status: 'draft' }, { ...college, status: 'archived' },
            { ...college, isDeleted: true }, { ...college, _id: new Types.ObjectId() }, { ...college, slug: '../admin' },
        ]) {
            const result = presentReadinessCollege(saved, candidate, '2026-12-28');
            expect(result).toMatchObject({ available: false, label: saved.entityName, note: saved.note });
            expect(result).not.toHaveProperty('notices');
            expect(result).not.toHaveProperty('slug');
            expect(result).not.toHaveProperty('calendarChoices');
        }
    });
    it('does not match a similar name, unreviewed provenance or spoofed website; unsafe live links suppressed', () => {
        for (const changed of [
            { ...college, name: 'National Law University (other campus)' },
            { ...college, cityName: 'Bangalore' }, { ...college, ownership: 'Private' }, { ...college, dataSourceNote: 'Unreviewed' },
            { ...college, contact: { website: 'https://nludelhi.ac.in.attacker.example' } },
        ]) {
            const result = presentReadinessCollege(saved, changed, '2026-12-28');
            expect(result).toMatchObject({ available: true, notices: [] });
        }
        const unsafe = presentReadinessCollege(saved, { ...college, contact: { website: 'javascript:alert(1)' }, currentProgrammes: [{ _id: new Types.ObjectId(), courseName: 'Programme', provenance: { admissionsUrl: 'javascript:alert(2)' } }] }, '2026-12-28');
        expect(unsafe).toMatchObject({ available: true, website: null, programmes: [{ sourceUrl: null }], notices: [] });
    });
    it('handles degraded reads as unavailable rather than claiming an empty shortlist', async () => {
        mocks.read.mockRejectedValueOnce(new Error('unavailable'));
        expect(await getApplicationReadiness('user', 1, now)).toEqual({ status: 'unavailable' });
        mocks.read.mockResolvedValue({ items: [], colleges: [], hasNext: false });
        expect(await getApplicationReadiness('user', 1, now)).toMatchObject({ status: 'ready', items: [] });
    });
    it('summarises dates only from displayed owner records, never broad national notices', async () => {
        mocks.read.mockResolvedValue({ items: [saved], colleges: [college], hasNext: false });
        const data = await getApplicationReadiness('owner', 1, now);
        expect(mocks.read).toHaveBeenCalledWith('owner', 1);
        expect(data).toMatchObject({ status: 'ready', items: [{ available: true }], today: '2026-12-27' });
        if (data.status === 'ready') {
            expect(data.futurePublished).toBeGreaterThan(0);
            expect(data.futurePublished + data.otherUpcoming).toBeLessThan(institutionAdmissionNotices.flatMap(n => n.milestones).length);
        }
    });
});

describe('private note action', () => {
    const input = { savedId: String(saved._id), expectedRevision: readinessNoteRevision(saved.note), note: 'Confirm documents' };
    it('requires a live account and cannot accept arbitrary owner or college identifiers', async () => {
        mocks.actor.mockResolvedValue(null);
        expect(await saveReadinessNoteAction(input)).toMatchObject({ ok: false, code: 'UNAUTHENTICATED' });
        mocks.actor.mockResolvedValue({ id: 'owner' });
        expect(await saveReadinessNoteAction({ ...input, userId: 'foreign' })).toMatchObject({ ok: false, code: 'VALIDATION' });
        expect(mocks.save).not.toHaveBeenCalled();
    });
    it('passes only the live actor to the owner-scoped CAS and gives one generic lost/foreign/stale error', async () => {
        mocks.actor.mockResolvedValue({ id: 'owner' });
        mocks.save.mockResolvedValue(null);
        const stale = await saveReadinessNoteAction(input);
        expect(stale).toMatchObject({ ok: false, code: 'CONFLICT' });
        expect(await saveReadinessNoteAction({ ...input, savedId: String(new Types.ObjectId()) })).toEqual(stale);
        expect(mocks.save).toHaveBeenCalledWith('owner', input);
        mocks.save.mockResolvedValue({ note: input.note, revision: readinessNoteRevision(input.note) });
        expect(await saveReadinessNoteAction(input)).toMatchObject({ ok: true, data: { note: input.note } });
    });
});

describe('private note reload action', () => {
    it('accepts only a saved row id and current actor, applies account rate limit, returns note/revision only', async () => {
        const id = String(saved._id);
        mocks.actor.mockResolvedValueOnce(null);
        expect(await reloadReadinessNoteAction(id)).toMatchObject({ ok: false, code: 'UNAUTHENTICATED' });
        mocks.actor.mockResolvedValue({ id: 'owner' });
        expect(await reloadReadinessNoteAction({ savedId: id, userId: 'other' })).toMatchObject({ ok: false, code: 'VALIDATION' });
        mocks.limit.mockResolvedValueOnce({ success: false });
        expect(await reloadReadinessNoteAction(id)).toMatchObject({ ok: false, code: 'RATE_LIMITED' });
        expect(mocks.reload).not.toHaveBeenCalled();
        mocks.limit.mockResolvedValue({ success: true });
        mocks.reload.mockResolvedValueOnce({ note: 'Current', revision: 'r2' });
        expect(await reloadReadinessNoteAction(id)).toMatchObject({ ok: true, data: { note: 'Current', revision: 'r2' } });
        expect(mocks.reload).toHaveBeenCalledExactlyOnceWith('owner', id);
        expect(mocks.limit).toHaveBeenCalledWith({ key: 'readiness:note:reload', identifier: 'owner', limit: 30, windowSeconds: 60 });
        expect(mocks.save).not.toHaveBeenCalled();
    });
    it('gives identical generic results for unavailable/foreign row IDs without a write', async () => {
        mocks.actor.mockResolvedValue({ id: 'owner' });
        mocks.limit.mockResolvedValue({ success: true });
        mocks.reload.mockResolvedValue(null);
        expect(await reloadReadinessNoteAction(String(saved._id))).toEqual(await reloadReadinessNoteAction(String(new Types.ObjectId())));
        expect(mocks.save).not.toHaveBeenCalled();
    });
});
