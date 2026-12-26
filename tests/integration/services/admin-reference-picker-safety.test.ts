import { describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { Exam } from '@/db/models/exam.model';
import { NewsPost } from '@/db/models/content.model';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { getReferenceOptions, updateResourceDoc } from '@/services/admin/crud.service';
const id = () => new Types.ObjectId();
const actor = { id: id().toHexString(), roles: ['super_admin'], name: 'Fixture staff', email: 'staff@example.invalid', permissions: ['news.manage'] };
describe('reference permissions against ephemeral MongoDB', () => {
    it('initial options stay small and a 1001st catalogue record is findable by authorized literal search', async () => {
        const late = id();
        await Exam.collection.insertMany([
            ...Array.from({ length: 1000 }, (_, index) => ({
                _id: id(), shortName: 'A Fixture ' + String(index).padStart(4, '0'),
                slug: 'fixture-' + index, status: 'published', isDeleted: false,
            })),
            { _id: late, shortName: 'Z Fixture [special]', slug: 'fixture-last', status: 'published', isDeleted: false },
            { _id: id(), shortName: 'Z Fixture [special] Hidden', slug: 'fixture-hidden', status: 'archived', isDeleted: true },
        ]);
        const allowed = { ...actor, permissions: [...actor.permissions, 'exam.read'] };
        const initial = await getReferenceOptions(allowed, 'Exam', 'shortName');
        expect(initial).toHaveLength(40);
        expect(initial.some(option => option.value === String(late))).toBe(false);
        expect(await getReferenceOptions(allowed, 'Exam', 'shortName', 'Fixture')).toHaveLength(60);
        expect(await getReferenceOptions(allowed, 'Exam', 'shortName', 'Z Fixture [special]')).toEqual([
            { label: 'Z Fixture [special]', value: String(late) },
        ]);
        await expect(getReferenceOptions(actor, 'Exam', 'shortName', 'Z Fixture')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    });

    it('authorized picker excludes soft-deleted labels; denied actor preserves old reference, cannot replace or clear', async () => {
        const visible = id(), hidden = id(), news = id();
        await Exam.collection.insertMany([{ _id: visible, shortName: 'Visible', slug: 'visible', status: 'published', isDeleted: false }, { _id: hidden, shortName: 'Hidden', slug: 'hidden', status: 'archived', isDeleted: true }]);
        await NewsPost.collection.insertOne({ _id: news, title: 'Fixture', slug: 'fixture', status: 'draft', targetExam: hidden, targetExamName: 'Hidden' });
        const allowed = { ...actor, permissions: [...actor.permissions, 'exam.read'] };
        expect(await getReferenceOptions(allowed, 'Exam', 'shortName')).toEqual([{ label: 'Visible', value: String(visible) }]);
        await expect(getReferenceOptions(actor, 'Exam', 'shortName')).rejects.toMatchObject({ code: 'FORBIDDEN' });
        await updateResourceDoc(ADMIN_RESOURCES.news, String(news), { title: 'Edited' }, actor);
        await updateResourceDoc(ADMIN_RESOURCES.news, String(news), { targetExam: String(hidden) }, actor);
        expect(String((await NewsPost.findById(news).lean())?.targetExam)).toBe(String(hidden));
        await expect(updateResourceDoc(ADMIN_RESOURCES.news, String(news), { targetExam: String(visible) }, actor)).rejects.toMatchObject({ code: 'FORBIDDEN' });
        await expect(updateResourceDoc(ADMIN_RESOURCES.news, String(news), { targetExam: undefined }, actor)).rejects.toMatchObject({ code: 'FORBIDDEN' });
        expect(String((await NewsPost.findById(news).lean())?.targetExam)).toBe(String(hidden));
        await updateResourceDoc(ADMIN_RESOURCES.news, String(news), { targetExam: undefined }, allowed);
        const cleared = await NewsPost.findById(news).lean();
        expect(cleared?.targetExam).toBeUndefined();
        expect(cleared?.targetExamName).toBeUndefined();
    });
});
