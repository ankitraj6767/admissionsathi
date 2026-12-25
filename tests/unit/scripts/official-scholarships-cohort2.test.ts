import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ObjectId, type Db, type Document, type MongoClient, type WithId } from 'mongodb';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import raw from '../../../data/verified/scholarships-state-central-cohort2.json';
import { buildCohort2Plan, cohort2PlanHash, fieldsFor, runCohort2, validateCohort2, writeVerifiedBackup } from '../../../scripts/import-official-scholarships-cohort2';

const data = validateCohort2(raw);
type Row = WithId<Document>;

describe('reviewed additional scholarship programme evidence', () => {
    it('contains exactly ten independent programme references with explicit evidence scopes', () => {
        expect(data.schemes).toHaveLength(10);
        expect(new Set(data.schemes.map(s => s.slug)).size).toBe(10);
        expect(data.schemes.filter(s => s.cycleStatus === 'current-portal')).toHaveLength(3);
        expect(data.schemes.find(s => s.slug.includes('odisha'))?.overview).toContain('umbrella');
        expect(data.schemes.find(s => s.slug.includes('inspire'))?.notice).toContain('14 December 2026');
        expect(data.schemes.find(s => s.slug.includes('inspire'))?.cycle).toContain('SHE-2025');
        expect(data.schemes.find(s => s.slug.includes('swami'))?.notice).toContain('18 December 2026');
        for (const s of data.schemes.filter(s => s.slug.includes('maharashtra'))) {
            expect(s.notice).toContain('31 December 2026');
            expect(s.notice).toContain('1.0');
            expect(s.portal).toBe('https://mahadbt2.maharashtra.gov.in/');
        }
    });
    it('rejects fabricated structured terms, identity changes, nonofficial URLs and tampered cycle evidence', () => {
        for (const mutate of [
            (v: typeof raw) => { Object.assign(v.schemes[0]!, { amountMin: 50000 }); },
            (v: typeof raw) => { v.schemes[0]!.name = 'Fake scholarship'; },
            (v: typeof raw) => { v.schemes[0]!.sourceUrl = 'https://example.org/fake'; },
            (v: typeof raw) => { v.schemes[0]!.cycle = '2026–27 confirmed eligibility'; },
            (v: typeof raw) => { v.schemes[0]!.notice = 'Applications are all open now.'; },
        ]) {
            const copy = structuredClone(raw); mutate(copy);
            expect(() => validateCohort2(copy)).toThrow();
        }
    });
    it('puts source, date and cycle in details without structured awards, deadlines or inferred eligibility', () => {
        for (const s of data.schemes) {
            const fields = fieldsFor(s, data);
            expect(fields.sourceUrl).toBe(s.sourceUrl);
            expect(fields.sourceNote).toContain('not an eligibility decision');
            expect(fields.sourceRetrievedAt).toBeInstanceOf(Date);
            expect(fields.detailsHtml).toContain(s.cycle.replaceAll('&', '&amp;'));
            expect(fields.detailsHtml).toContain('Issuer programme reference');
            expect(fields.targetLevels).toEqual([]);
            expect(fields.targetCategories).toEqual([]);
            for (const key of ['amountMin', 'amountMax', 'amountNote', 'applicationStart', 'applicationDeadline', 'maxFamilyIncome', 'minPercentage', 'genderRestriction']) {
                expect(fields).not.toHaveProperty(key);
            }
        }
    });
    it('respects existing aliases, draft/deleted records, source conflicts and refuses reclassification', () => {
        const existing: Row[] = [
            { _id: new ObjectId(), name: 'SVMCM Scholarship', slug: 'operator-svmcm', status: 'draft' },
            { _id: new ObjectId(), name: 'e-Medhabruti Scholarship', slug: 'historic-edited', isDeleted: true },
            { _id: new ObjectId(), name: 'Other title', sourceUrl: data.schemes[0]!.sourceUrl },
            { _id: new ObjectId(), slug: 'mysy-scholarship', name: 'Edited MYSY Title', amountMax: 123456 },
        ];
        const before = structuredClone(existing.map(x => ({ ...x, _id: String(x._id) })));
        const plan = buildCohort2Plan('offline', data, existing);
        expect(plan.changes).toHaveLength(6); expect(plan.warnings).toHaveLength(4);
        expect(existing.map(x => ({ ...x, _id: String(x._id) }))).toEqual(before);
    });
    it('deterministic inserts become zero-change replays even while views increase', () => {
        const plan = buildCohort2Plan('offline', data, []);
        expect(plan.changes).toHaveLength(10);
        const replay = buildCohort2Plan('offline', data, plan.changes.map(r => ({ ...r, viewCount: 5 })));
        expect(replay.changes).toHaveLength(0); expect(replay.warnings).toHaveLength(0);
        const drift = buildCohort2Plan('offline', data, [{_id: new ObjectId(), name: 'Unrelated'}]);
        expect(cohort2PlanHash(drift)).not.toBe(cohort2PlanHash(plan));
    });
});

describe('preview, backup and exact digest gate without database access', () => {
    let rows: Row[];
    let insert: ReturnType<typeof vi.fn>;
    let tx: ReturnType<typeof vi.fn>;
    let path: string;
    beforeEach(() => {
        rows = [];
        insert = vi.fn(async (row: Row) => { rows.push(row); return { acknowledged: true }; });
        tx = vi.fn(async (fn: () => Promise<unknown>) => fn());
        path = mkdtempSync(join(tmpdir(), 'scholarship-cohort2-'));
    });
    function fake() {
        const collection = {
            find: () => ({ sort: () => ({ toArray: async () => [...rows] }) }),
            indexes: async () => [{ key: { slug: 1 }, unique: true }],
            insertOne: insert,
        };
        return {
            db: { databaseName: 'offline', collection: () => collection } as unknown as Db,
            client: { withSession: async (fn: (s: unknown) => unknown) => fn({ withTransaction: tx }) } as unknown as Pick<MongoClient, 'withSession'>,
        };
    }
    it('dry run writes nothing, requires exact plan digest, backs up before mocked apply and verifies results', async () => {
        const { db, client } = fake();
        const backup = join(path, 'cohort.ejson');
        const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
        try {
            const preview = await runCohort2(db, client, {});
            expect(insert).not.toHaveBeenCalled(); expect(tx).not.toHaveBeenCalled();
            await expect(runCohort2(db, client, { apply: true, expectPlanSha: '0'.repeat(64), backup })).rejects.toThrow(/drift/i);
            expect(insert).not.toHaveBeenCalled();
            insert.mockImplementation(async (row: Row) => {
                expect(readFileSync(backup, 'utf8')).toContain('existingSha');
                rows.push(row); return { acknowledged: true };
            });
            const after = await runCohort2(db, client, { apply: true, expectPlanSha: cohort2PlanHash(preview), backup });
            expect(insert).toHaveBeenCalledTimes(10); expect(tx).toHaveBeenCalledTimes(1);
            expect(after.changes).toHaveLength(0);
            expect(after.warnings).toHaveLength(0);
            expect(statSync(backup).mode & 0o777).toBe(0o600);
        } finally { spy.mockRestore(); rmSync(path, { recursive: true, force: true }); }
    });
    it('rejects an inconsistent backup snapshot', () => {
        try {
            const plan = buildCohort2Plan('offline', data, []);
            expect(() => writeVerifiedBackup(plan, join(path, 'backup.ejson'), [{ _id: new ObjectId() }])).toThrow(/drift/i);
        } finally { rmSync(path, { recursive: true, force: true }); }
    });
});
