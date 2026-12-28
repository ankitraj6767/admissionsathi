import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import '@/db/models';
import { CollegeCourse } from '@/db/models/college.model';
import { getProgrammeEvidence, listProgrammeEvidence, parseProgrammeReviewQuery, updateProgrammeEvidence } from '@/services/admin/programme-evidence.service';
import type { SessionActor } from '@/lib/auth/rbac';

const editor: SessionActor = {
    id: String(new Types.ObjectId()), name: 'College editor', email: 'editor@example.invalid',
    roles: ['college_manager'], permissions: ['college.read', 'college.update'],
};
const reader: SessionActor = { ...editor, permissions: ['college.read'] };

async function seed(overrides: Record<string, unknown> = {}) {
    return CollegeCourse.create({
        college: new Types.ObjectId(), course: new Types.ObjectId(),
        collegeName: 'Test institution', collegeSlug: 'test-institution',
        courseName: 'Test programme', level: 'UG', durationLabel: '4 years',
        annualFee: 10000, totalSeats: 60, status: 'active',
        ...overrides,
    });
}

function unsourced(id: string, expectedUpdatedAt: string) {
    return {
        id, expectedUpdatedAt, programmeSourceUrl: '', admissionsUrl: '', retrievedOn: '',
        admissionStatus: 'unknown', studyMode: 'unknown', evidenceNote: '',
    };
}

function sourced(id: string, expectedUpdatedAt: string) {
    return {
        ...unsourced(id, expectedUpdatedAt),
        programmeSourceUrl: 'https://institute.edu/programme',
        admissionsUrl: 'https://institute.edu/admissions',
        retrievedOn: '2026-12-24',
        evidenceNote: 'The official source confirms this admission cycle.',
    };
}

describe('programme evidence editor against real MongoDB', () => {
    it('never supplies an open or closed default and supports explicit source-backed states', async () => {
        const row = await seed();
        const before = await getProgrammeEvidence(editor, String(row.id));
        expect(before?.admissionStatus).toBe('unknown');
        expect(before?.studyMode).toBe('unknown');
        expect(row.admissionOpen).toBeUndefined();

        const open = await updateProgrammeEvidence(editor, {
            ...sourced(String(row.id), before!.updatedAt!), admissionStatus: 'open', studyMode: 'Full Time',
        });
        expect(open.updated.admissionStatus).toBe('open');
        expect(open.updated.studyMode).toBe('Full Time');
        expect(open.updated.provenance?.sourceId).toBe('manual:' + row.id);
        expect((await CollegeCourse.findById(row.id).lean())?.admissionOpen).toBe(true);

        const unknown = await updateProgrammeEvidence(editor, sourced(String(row.id), open.updated.updatedAt!));
        expect(unknown.updated.admissionStatus).toBe('unknown');
        expect(unknown.updated.studyMode).toBe('unknown');
        const persisted = await CollegeCourse.findById(row.id).lean();
        expect(persisted?.admissionOpen).toBeUndefined();
        expect(persisted?.studyMode).toBeUndefined();
        expect(persisted?.annualFee).toBe(10000);
        expect(persisted?.totalSeats).toBe(60);
    });

    it('retains imported evidence, untouched metrics and identity; rejects stale versions and evidence erasure', async () => {
        const row = await seed({
            admissionOpen: true,
            studyMode: 'Hybrid',
            provenance: {
                sourceId: 'verified:existing-import',
                programmeSourceUrl: 'https://institute.edu/programme',
                admissionsUrl: 'https://institute.edu/admissions',
                retrievedOn: '2026-12-20',
                additionalEvidenceUrls: ['https://institute.edu/notice'],
                admissionRoute: 'Institution process',
                evidenceNote: 'Original evidence',
            },
        });
        const before = await getProgrammeEvidence(editor, String(row.id));
        const closed = await updateProgrammeEvidence(editor, {
            ...sourced(String(row.id), before!.updatedAt!), admissionStatus: 'closed',
        });
        expect(closed.updated.admissionStatus).toBe('closed');
        expect(closed.updated.provenance).toMatchObject({
            sourceId: 'verified:existing-import',
            additionalEvidenceUrls: ['https://institute.edu/notice'],
            admissionRoute: 'Institution process',
        });
        const persisted = await CollegeCourse.findById(row.id).lean();
        expect(persisted?.admissionOpen).toBe(false);
        expect(persisted?.studyMode).toBeUndefined();
        expect(String(persisted?.college)).toBe(String(row.college));
        expect(persisted?.annualFee).toBe(10000);
        await expect(updateProgrammeEvidence(editor, sourced(String(row.id), '2020-01-01T00:00:00.000Z'))).rejects.toMatchObject({ code: 'STALE' });
        await expect(updateProgrammeEvidence(editor, unsourced(String(row.id), closed.updated.updatedAt!))).rejects.toMatchObject({ code: 'CONFLICT' });
        expect((await CollegeCourse.findById(row.id).lean())?.provenance?.sourceId).toBe('verified:existing-import');
    });

    it('rejects writes without both college permissions or staff role', async () => {
        const row = await seed();
        const before = await getProgrammeEvidence(reader, String(row.id));
        const input = sourced(String(row.id), before!.updatedAt!);
        for (const actor of [
            reader,
            { ...editor, permissions: ['college.update'] },
            { ...editor, roles: ['student'] },
        ]) await expect(updateProgrammeEvidence(actor, input)).rejects.toMatchObject({ code: 'FORBIDDEN' });
        const unchanged = await CollegeCourse.findById(row.id).lean();
        expect(unchanged?.provenance).toBeUndefined();
        await expect(getProgrammeEvidence({ roles: ['college_manager'], permissions: [] }, String(row.id))).rejects.toMatchObject({ code: 'FORBIDDEN' });
    });

    it('partitions only literal scalar admission states and restricts exact college/status scopes', async () => {
        const open = await seed({ courseName: 'Scalar open', admissionOpen: true });
        const closed = await seed({ courseName: 'Scalar closed', admissionOpen: false });
        const missing = await seed({ courseName: 'Missing admission' });
        const array = await seed({ courseName: 'Array admission' });
        const string = await seed({ courseName: 'String admission' });
        const nullValue = await seed({ courseName: 'Null admission' });
        const foreign = await seed({ courseName: 'Foreign college', collegeSlug: 'other-institution', admissionOpen: true });
        const arraySlug = await seed({ courseName: 'Malformed college slug', admissionOpen: true });
        const arrayStatus = await seed({ courseName: 'Malformed active status', admissionOpen: true });
        const inactive = await seed({ courseName: 'Inactive programme', status: 'inactive' });
        await CollegeCourse.collection.updateOne({_id:array._id}, {$set:{admissionOpen:[true,false]} as never});
        await CollegeCourse.collection.updateOne({_id:string._id}, {$set:{admissionOpen:'true'} as never});
        await CollegeCourse.collection.updateOne({_id:nullValue._id}, {$set:{admissionOpen:null} as never});
        await CollegeCourse.collection.updateOne({_id:arraySlug._id}, {$set:{collegeSlug:['test-institution','other-institution']} as never});
        await CollegeCourse.collection.updateOne({_id:arrayStatus._id}, {$set:{status:['active','inactive']} as never});
        const scoped = {college:'test-institution'};
        const listings = await Promise.all(['open','closed','unknown'].map(admission=>listProgrammeEvidence(reader,parseProgrammeReviewQuery({...scoped,admission}))));
        expect(listings.map(r=>r.total)).toEqual([1,1,4]);
        expect(listings[0]!.rows.map(r=>r.id)).toEqual([String(open._id)]);
        expect(listings[1]!.rows.map(r=>r.id)).toEqual([String(closed._id)]);
        expect(new Set(listings[2]!.rows.map(r=>r.id))).toEqual(new Set([missing,array,string,nullValue].map(r=>String(r._id))));
        expect(listings[2]!.rows.every(r=>r.admissionStatus==='unknown')).toBe(true);
        const deliberateAll = await listProgrammeEvidence(reader,parseProgrammeReviewQuery({status:'all'}));
        expect(deliberateAll.total).toBe(10);
        expect(deliberateAll.rows.find(r=>r.id===String(arrayStatus._id))?.status).toBe('unknown');
        expect(deliberateAll.rows.find(r=>r.id===String(foreign._id))?.admissionStatus).toBe('open');
        expect(deliberateAll.rows.find(r=>r.id===String(inactive._id))?.status).toBe('inactive');
        const inactiveOnly=await listProgrammeEvidence(reader,parseProgrammeReviewQuery({status:'inactive',...scoped}));
        expect(inactiveOnly.rows.map(r=>r.id)).toEqual([String(inactive._id)]);
    });

    it('rejects malformed or repeated review scopes, never widens them and retains permission precedence', async () => {
        await seed();
        const invalid:Record<string,unknown>[]=[
            {college:['test-institution','other-institution']},{college:''},{college:'../../unsafe'},
            {status:['active','all']},{status:'unknown'},{status:''},
            {admission:['open','closed']},{admission:'yes'},{admission:''},
            {page:'0'},{page:'1001'},{page:'01'},{page:'1.5'},{page:''},{page:['1','2']},
            {q:['a','b']},{q:'x'.repeat(101)},
        ];
        for(const raw of invalid) {
            const query=parseProgrammeReviewQuery(raw);
            expect(query).toBeNull();
            await expect(listProgrammeEvidence(reader,query)).rejects.toMatchObject({code:'CONFLICT'});
        }
        await expect(listProgrammeEvidence({...reader,permissions:[]},null)).rejects.toMatchObject({code:'FORBIDDEN'});
        expect((await listProgrammeEvidence(reader,parseProgrammeReviewQuery({}))).total).toBe(1);
        expect(await CollegeCourse.countDocuments({})).toBe(1);
    });

    it('lists unknown and explicitly closed programmes separately using bounded filters', async () => {
        await seed({ courseName: 'Unknown' });
        await seed({ courseName: 'Closed', admissionOpen: false });
        await seed({ courseName: 'Open', admissionOpen: true });
        await seed({ courseName: 'Archived', status: 'archived' });
        const unknown = await listProgrammeEvidence(reader, parseProgrammeReviewQuery({ admission: 'unknown' }));
        const closed = await listProgrammeEvidence(reader, parseProgrammeReviewQuery({ admission: 'closed' }));
        expect(unknown.rows.map((row) => row.courseName)).toEqual(['Unknown']);
        expect(closed.rows.map((row) => row.courseName)).toEqual(['Closed']);
        expect(unknown.total).toBe(1);
    });
});
