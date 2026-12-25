import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { College, CollegeCourse } from '@/db/models/college.model';
import { SavedItem } from '@/db/models/system.model';
import { readSavedReadinessPage, saveOwnedReadinessNote } from '@/db/repositories/application-readiness.repository';
import { readinessNoteRevision } from '@/lib/readiness-note';

const owner = String(new Types.ObjectId()), other = String(new Types.ObjectId());
async function seedCollege(slug: string, status = 'published') {
    return College.create({ name: slug, slug, state: new Types.ObjectId(), stateName: 'Delhi', city: new Types.ObjectId(), cityName: 'New Delhi', ownership: 'Government', status });
}
async function seedSaved(college: Types.ObjectId, user = owner, note?: string) {
    return SavedItem.create({ user, entityType: 'college', entityId: college, entityName: 'Old personal label', entitySlug: 'stale-label', note });
}
describe('saved readiness owner and note guards (ephemeral Mongo only)', () => {
    it('reads only owner rows, current published identities and bounded active programme records', async () => {
        const published = await seedCollege('current-college');
        const archived = await seedCollege('archived-college', 'archived');
        const foreign = await seedCollege('foreign-college');
        await seedSaved(published._id); await seedSaved(archived._id); await seedSaved(foreign._id, other);
        for (let i = 0; i < 8; i++) await CollegeCourse.create({
            college: published._id, collegeName: published.name, collegeSlug: published.slug,
            course: new Types.ObjectId(), courseName: 'Programme ' + i, level: 'Undergraduate',
            durationLabel: '4 years', status: i === 0 ? 'archived' : 'active',
        });
        const result = await readSavedReadinessPage(owner, 1);
        expect(result.items).toHaveLength(2);
        expect(result.colleges.map(row => row.slug)).toEqual(['current-college']);
        expect(result.colleges[0].currentProgrammes).toHaveLength(6);
        expect(result.colleges[0].currentProgrammes.map(row => row.courseName)).not.toContain('Programme 0');
        expect(await SavedItem.countDocuments()).toBe(3);
    });
    it('preserves a legacy note verbatim on read and no-change save; exactly one competing note edit succeeds', async () => {
        const college = await seedCollege('current-college');
        const saved = await seedSaved(college._id);
        await SavedItem.collection.updateOne({ _id: saved._id }, { $set: { note: '  legacy private note  ' } });
        const before = await readSavedReadinessPage(owner, 1);
        expect(before.items[0].note).toBe('  legacy private note  ');
        const input = { savedId: String(saved._id), expectedRevision: readinessNoteRevision(before.items[0].note), note: '  legacy private note  ' };
        expect(await saveOwnedReadinessNote(owner, input)).toEqual({ note: input.note, revision: input.expectedRevision });
        expect((await SavedItem.findById(saved._id).lean())?.note).toBe(input.note);
        const results = await Promise.all([saveOwnedReadinessNote(owner, { ...input, note: 'First edited note' }), saveOwnedReadinessNote(owner, { ...input, note: 'Second edited note' })]);
        const winning = results.find(Boolean)!;
        expect(results.filter(Boolean)).toHaveLength(1);
        expect((await SavedItem.findById(saved._id).lean())?.note).toBe(winning.note);
        expect(await saveOwnedReadinessNote(owner, { ...input, note: 'Stale overwrite' })).toBeNull();
        const cleared = await saveOwnedReadinessNote(owner, { savedId: input.savedId, expectedRevision: winning.revision, note: '' });
        expect(cleared).toEqual({ note: '', revision: readinessNoteRevision(undefined) });
        expect((await SavedItem.findById(saved._id).lean())?.note).toBeUndefined();
    });
    it('cannot edit another owner, archived/deleted college, missing row or non-college saved item', async () => {
        const college = await seedCollege('current-college');
        const saved = await seedSaved(college._id, owner, 'private');
        const input = { savedId: String(saved._id), expectedRevision: readinessNoteRevision('private'), note: 'modified' };
        expect(await saveOwnedReadinessNote(other, input)).toBeNull();
        await College.updateOne({ _id: college._id }, { $set: { status: 'archived' } }).exec();
        expect(await saveOwnedReadinessNote(owner, input)).toBeNull();
        await College.updateOne({ _id: college._id }, { $set: { status: 'published', isDeleted: true } }).exec();
        expect(await saveOwnedReadinessNote(owner, input)).toBeNull();
        expect((await SavedItem.findById(saved._id).lean())?.note).toBe('private');
        expect(await saveOwnedReadinessNote(owner, { ...input, savedId: String(new Types.ObjectId()) })).toBeNull();
        const article = await SavedItem.create({ user: owner, entityType: 'article', entityId: college._id, entityName: 'Article', entitySlug: 'article', note: 'private' });
        expect(await saveOwnedReadinessNote(owner, { ...input, savedId: String(article._id) })).toBeNull();
    });
});
