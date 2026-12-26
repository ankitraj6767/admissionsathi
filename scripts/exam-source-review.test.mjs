import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ObjectId } from 'mongodb';
import { planExamIdentities } from './import-verified-exam-identities.mjs';
import * as reviewModule from '../src/lib/admin/exam-source-review.ts';
const { EXAM_SOURCE_ROWS, EXAM_SOURCE_COHORTS, compareExamSources } = reviewModule.default ?? reviewModule;

test('source review has the same collision boundary as the exact operator importer for every cohort', () => {
    const now = new Date('2026-12-27T12:00:00Z');
    for (const { cohort } of EXAM_SOURCE_COHORTS) {
        const manifest = JSON.parse(readFileSync(new URL(`../data/verified/exam-identities-cohort-${cohort}.json`, import.meta.url), 'utf8'));
        const rows = EXAM_SOURCE_ROWS.filter(row => row.cohort === cohort);
        const [canonical, alias, prior, deterministic, orphan] = rows;
        const exams = [
            { _id: new ObjectId(), slug: canonical.slug, status: 'archived', isDeleted: true },
            { _id: new ObjectId(), slug: `fixture-alias-${cohort}`, name: alias.aliases[0] ?? alias.shortName },
            { _id: new ObjectId(), slug: `fixture-history-${cohort}`, slugHistory: [{ slug: prior.slug }] },
            { _id: new ObjectId(deterministic.expectedExamId), slug: `fixture-id-${cohort}`, name: 'Unrelated source' },
        ];
        const examdates = [{ _id: new ObjectId(), exam: new ObjectId(orphan.expectedExamId) }];
        const comparison = compareExamSources(exams, examdates);
        const sourceSlugs = new Set(rows.map(row => row.slug));
        const reviewedSkips = comparison.rows.filter(row => sourceSlugs.has(row.slug) && row.state !== 'missing').map(row => row.slug).sort();
        const plan = planExamIdentities('fixture', manifest, { exams, examdates, courses: [] }, { now, cohort });
        assert.deepEqual(reviewedSkips, plan.skipped.map(row => row.slug).sort(), `cohort ${cohort} exact identity boundary drift`);
        assert.equal(plan.inserts.length, rows.length - reviewedSkips.length);
    }
});
