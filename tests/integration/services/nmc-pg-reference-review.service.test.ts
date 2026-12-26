import { ObjectId } from 'mongodb';
import { afterEach, describe, expect, it } from 'vitest';
import { mongoose } from '@/db/connect';
import { NMC_REFERENCE_COLLECTION, NMC_REVIEW_PROFILES } from '@/lib/admin/nmc-pg-reference-review';
import { getNmcReferenceReview } from '@/services/admin/nmc-pg-reference-review.service';
import { NMC_PG_SOURCE } from '@/lib/nmc-pg-source';
const actor = { roles: ['super_admin'], permissions: ['college.read','college.update','course.read'] };
const registry = () => mongoose.connection.db!.collection<{ _id: string; [key: string]: unknown }>(NMC_REFERENCE_COLLECTION);
afterEach(async () => { await registry().deleteMany({}); });
describe('NMC draft review against disposable real MongoDB', () => {
    it('preserves BSON identity, detects extra fields and edition conflicts, and never edits data', async () => {
        const [profile] = NMC_REVIEW_PROFILES;
        const i = profile.identity;
        const id = new ObjectId();
        const colleges = mongoose.connection.db!.collection('colleges');
        await colleges.insertOne({ _id:id,name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker });
        const draft = (row: typeof profile.rows[number]) => ({
            _id:'nmc-pg-2026-11-06:'+row.serial,kind:'official-medical-pg-programme-reference',reviewState:'draft',
            issuer:'National Medical Commission',sourceUrl:NMC_PG_SOURCE,sourcePdfPage:row.page,sourceSerial:row.serial,
            sourcePdfSha256:'2c6365c0166506a2b50f2a0ed7572986d8baa479e1a70276455370fd202003be',
            reviewedMatrixSha256:'756f663af7098c0b5105b4466e325963e80fa31fa7ce9cd6cf44cf78734798f8',
            reviewedProfileSha256:'4a8f3ef517618d58d5617b9738535bb4a4b6c6854aeafe060e35c50469979619',
            sourcePublishedOn:'2026-11-06',sourceReviewedOn:'2026-12-27',academicCycle:'2026–27',sourceInstitutionCode:i.code,
            sourceInstitutionName:profile.sourceInstitution,sourceProgrammeName:row.programme,sourceCourseType:row.type,
            approvedIntakeSnapshot:row.seats,approvedIntakeAsOf:'2026-11-06',canonicalInstitutionSourceId:i.sourceId,institutionReferenceCollegeId:id,
        });
        await registry().insertMany([draft(profile.rows[0]), {...draft(profile.rows[1]),privateNote:'do-not-expose'}, {_id:'nmc-pg-2026-11-06:unexpected-private'}, {_id:'nmc-pg-2027-01-01:1'}]);
        const first = await getNmcReferenceReview(actor);
        expect(first?.counts).toEqual({exact:1,conflict:1,missing:25,blocked:78});
        expect(first?.storedEditionDocs).toBe(3);
        expect(first?.unexpectedEditionDocs).toBe(1);
        expect(JSON.stringify(first)).not.toMatch(/do-not-expose|unexpected-private/);
        await colleges.insertOne({_id:new ObjectId(),name:i.name,stateName:i.state,status:'archived',isDeleted:true});
        const blocked = await getNmcReferenceReview(actor);
        expect(blocked?.profiles[0].anchor).toBe('ambiguous');
        expect(blocked?.counts.blocked).toBe(105);
        expect(blocked?.profiles[0].rows[0].stored).toBe(true);
        expect(await registry().countDocuments({})).toBe(4);
        expect(await colleges.countDocuments({})).toBe(2);
    });
    it('returns unavailable for oversized edition draft or projected identity; not false zero', async () => {
        await registry().insertOne({_id:'nmc-pg-2026-11-06:large',privateNote:'x'.repeat(17*1024)});
        expect(await getNmcReferenceReview(actor)).toBeNull();
    });
});
