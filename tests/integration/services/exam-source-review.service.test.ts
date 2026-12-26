import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { mongoose } from '@/db/connect';
import { Exam, ExamDate } from '@/db/models/exam.model';
import { EXAM_SOURCE_ROWS } from '@/lib/admin/exam-source-review';
import { getExamSourceReview } from '@/services/admin/exam-source-review.service';

const actor = { roles: ['exam_manager'], permissions: ['exam.read'] };

describe('source review against real isolated MongoDB', () => {
    it('includes protected identities and deterministic orphan dates without editing either collection', async () => {
        const [source, exact, orphan] = EXAM_SOURCE_ROWS;
        const exams = mongoose.connection.db!.collection(Exam.collection.name);
        const dates = mongoose.connection.db!.collection(ExamDate.collection.name);
        await exams.insertOne({
            _id: new Types.ObjectId(source!.expectedExamId), slug: source!.slug, name: 'Fixture edited source',
            status: 'archived', isDeleted: true, slugHistory: [],
        });
        await exams.insertOne({
            _id: new Types.ObjectId(exact!.expectedExamId), slug: exact!.slug, name: exact!.name, shortName: exact!.shortName,
            conductingBody: exact!.conductingBody, level: exact!.level, category: exact!.category, mode: [...exact!.mode],
            examYear: exact!.examYear, officialWebsite: exact!.officialWebsite, status: 'published', isDeleted: false,
        });
        await dates.insertOne({ _id: new Types.ObjectId(), exam: new Types.ObjectId(orphan!.expectedExamId) });
        const report = await getExamSourceReview(actor);
        expect(report?.stored).toBe(2);
        expect(report?.published).toBe(1);
        expect(report?.counts).toEqual({ exact: 1, review: 1, collision: 1, missing: EXAM_SOURCE_ROWS.length - 3 });
        expect(report?.rows.find(row => row.slug === source!.slug)?.matched[0]?.deleted).toBe(true);
        expect(await exams.countDocuments({})).toBe(2);
        expect(await dates.countDocuments({})).toBe(1);
    });
    it('fails closed on a legacy oversized identity instead of inferring missing records', async () => {
        await mongoose.connection.db!.collection(Exam.collection.name).insertOne({
            slug:'oversized-fixture', name:'x'.repeat(17 * 1024), status:'draft',
        });
        expect(await getExamSourceReview(actor)).toBeNull();
    });
});
