import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ find: vi.fn(), select: vi.fn(), max: vi.fn(), read: vi.fn(), exists: vi.fn(), collegeMax: vi.fn(), collegeRead: vi.fn(), update: vi.fn(), write: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: vi.fn() }));
vi.mock('@/db/models/system.model', () => ({ SavedItem: { findOne: mocks.find, updateOne: mocks.update } }));
vi.mock('@/db/models/college.model', () => ({ College: { exists: mocks.exists }, CollegeCourse: {} }));
import { readOwnedReadinessNote, saveOwnedReadinessNote } from '@/db/repositories/application-readiness.repository';
import { PUBLIC_COLLEGE_FILTER } from '@/config/demo-catalog';
import { readinessNoteRevision } from '@/lib/readiness-note';

const id = new Types.ObjectId(), entityId = new Types.ObjectId();
const row = { _id: id, entityId, note: '  previous note  ' };
const input = { savedId: String(id), expectedRevision: readinessNoteRevision(row.note), note: ' New next step ' };
beforeEach(() => {
    vi.resetAllMocks();
    mocks.find.mockReturnValue({ select: mocks.select });
    mocks.select.mockReturnValue({ maxTimeMS: mocks.max });
    mocks.max.mockReturnValue({ lean: () => ({ exec: mocks.read }) });
    mocks.read.mockResolvedValue(row);
    mocks.exists.mockReturnValue({ maxTimeMS: mocks.collegeMax });
    mocks.collegeMax.mockReturnValue({ exec: mocks.collegeRead });
    mocks.collegeRead.mockResolvedValue({ _id: entityId });
    mocks.update.mockReturnValue({ exec: mocks.write });
    mocks.write.mockResolvedValue({ matchedCount: 1 });
});
describe('owner-scoped exact-note compare-and-set', () => {
    it('checks exact public identity and uses the existing raw legacy note in the final write predicate', async () => {
        expect(await saveOwnedReadinessNote('owner', input)).toEqual({ note: 'New next step', revision: readinessNoteRevision('New next step') });
        expect(mocks.find).toHaveBeenCalledExactlyOnceWith({ _id: String(id), user: 'owner', entityType: 'college' });
        expect(mocks.exists).toHaveBeenCalledExactlyOnceWith({ _id: entityId, ...PUBLIC_COLLEGE_FILTER, isDeleted: { $ne: true }, slug: expect.any(RegExp) });
        expect(mocks.update).toHaveBeenCalledExactlyOnceWith({ _id: id, user: 'owner', entityType: 'college', entityId, note: row.note }, { $set: { note: 'New next step' } }, { runValidators: true });
    });
    it('never writes foreign, stale or disappeared records and does not reveal differing failure causes', async () => {
        mocks.read.mockResolvedValueOnce(null);
        expect(await saveOwnedReadinessNote('foreign', input)).toBeNull();
        expect(await saveOwnedReadinessNote('owner', { ...input, expectedRevision: readinessNoteRevision('different') })).toBeNull();
        mocks.collegeRead.mockResolvedValueOnce(null);
        expect(await saveOwnedReadinessNote('owner', input)).toBeNull();
        expect(mocks.update).not.toHaveBeenCalled();
    });
    it('leaves a no-change legacy note verbatim without any write', async () => {
        expect(await saveOwnedReadinessNote('owner', { ...input, note: row.note })).toEqual({ note: row.note, revision: input.expectedRevision });
        expect(mocks.update).not.toHaveBeenCalled();
    });
    it('reports a competing edit that wins the final CAS as a conflict, not a success', async () => {
        mocks.write.mockResolvedValueOnce({ matchedCount: 0 });
        expect(await saveOwnedReadinessNote('owner', input)).toBeNull();
    });
    it('clears only explicitly edited note and records absence as the next exact revision', async () => {
        expect(await saveOwnedReadinessNote('owner', { ...input, note: '   ' })).toEqual({ note: '', revision: readinessNoteRevision(undefined) });
        expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ note: row.note }), { $unset: { note: 1 } }, { runValidators: true });
    });
});

describe('owner-only conflict recovery read', () => {
    it('returns current raw owner note/revision while exposing no row identity and making no write', async () => {
        expect(await readOwnedReadinessNote('owner', String(id))).toEqual({ note: row.note, revision: readinessNoteRevision(row.note) });
        expect(mocks.find).toHaveBeenCalledExactlyOnceWith({ _id: String(id), user: 'owner', entityType: 'college' });
        expect(mocks.exists).toHaveBeenCalledExactlyOnceWith({ _id: entityId, ...PUBLIC_COLLEGE_FILTER, isDeleted: { $ne: true }, slug: expect.any(RegExp) });
        expect(mocks.update).not.toHaveBeenCalled();
    });
    it('returns no note for a foreign/missing saved row or no longer published college', async () => {
        mocks.read.mockResolvedValueOnce(null);
        expect(await readOwnedReadinessNote('foreign', String(id))).toBeNull();
        expect(mocks.exists).not.toHaveBeenCalled();
        mocks.collegeRead.mockResolvedValueOnce(null);
        expect(await readOwnedReadinessNote('owner', String(id))).toBeNull();
        expect(mocks.update).not.toHaveBeenCalled();
    });
});
