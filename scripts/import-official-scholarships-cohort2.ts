/* eslint-disable no-console */
// Source reference records only. No guessed award, deadline, or eligibility fields.
import { BSON, MongoClient, ObjectId, type Db, type Document, type WithId, type ClientSession } from 'mongodb';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { openSync, writeFileSync, fsyncSync, closeSync, readFileSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import manifest from '../data/verified/scholarships-state-central-cohort2.json';
import first from '../data/verified/scholarships-2026-27-official.json';

const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const ejson = (value: unknown) => BSON.EJSON.stringify(value, { relaxed: false });
const same = (left: unknown, right: unknown) => left === undefined || right === undefined
    ? left === right : ejson(left) === ejson(right);
const normalize = (value: unknown) => typeof value === 'string'
    ? value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim() : '';
const urlString = z.string().url().max(2000);
const schema = z.object({
    retrievedOn: z.literal('2026-12-26'),
    scope: z.literal('official-programme-reference'),
    schemes: z.array(z.object({
        slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100),
        name: z.string().min(8).max(220),
        provider: z.string().min(8).max(200),
        region: z.string().min(3).max(80),
        cycle: z.string().min(8).max(180),
        cycleStatus: z.enum(['historical', 'unknown', 'current-portal']),
        overview: z.string().min(40).max(1000),
        notice: z.string().min(40).max(1000),
        sourceUrl: urlString,
        sources: z.array(urlString).max(6),
        portal: urlString,
        aliases: z.array(z.string().min(3).max(220)).min(1).max(10),
    }).strict()).length(10),
}).strict();
export type Cohort2 = z.infer<typeof schema>;
type Scheme = Cohort2['schemes'][number];
const reviewed = schema.parse(manifest);
const hosts = new Set([
    'mahadbt.maharashtra.gov.in', 'mahadbt2.maharashtra.gov.in', 'svmcm.wb.gov.in', 'mysy.guj.nic.in',
    'www.kshec.kerala.gov.in', 'scholarship.kshec.kerala.gov.in', 'dhe.odisha.gov.in',
    'scholarship.odisha.gov.in', 'online-inspire.gov.in', 'telanganaepass.cgg.gov.in',
    'www.tnsocialwelfare.tn.gov.in', 'tnsocialwelfare.tn.gov.in', 'tils.tn.gov.in', 'stationeryprinting.tn.gov.in',
]);
function validateUrl(raw: string): void {
    const u = new URL(raw);
    if (u.protocol !== 'https:' || u.username || u.password || u.port || !hosts.has(u.hostname)
        || u.hash || [...u.searchParams.keys()].some(key => !['str', 'documentId'].includes(key))) {
        throw new Error('Unapproved source URL');
    }
}
export function validateCohort2(input: unknown): Cohort2 {
    const parsed = schema.parse(input);
    // This importer is deliberately locked to the exact repository-reviewed
    // cohort, not a generic untrusted importer. New evidence requires review.
    if (JSON.stringify(parsed) !== JSON.stringify(reviewed)) throw new Error('Manifest differs from the reviewed ten-programme cohort');
    const slugs = new Set(first.schemes.map(s => s.slug));
    const titles = new Set(first.schemes.map(s => normalize(s.name)));
    for (const s of parsed.schemes) {
        if (slugs.has(s.slug) || titles.has(normalize(s.name))) throw new Error('Duplicate scheme in official cohorts');
        slugs.add(s.slug); titles.add(normalize(s.name));
        [s.sourceUrl, ...s.sources, s.portal].forEach(validateUrl);
    }
    return parsed;
}
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const link = (url: string, label: string) => '<a href="' + escapeHtml(url) + '" rel="noopener noreferrer">' + escapeHtml(label) + '</a>';

export function fieldsFor(s: Scheme, d: Cohort2): Document {
    const statement = 'Official programme reference, not an eligibility decision. Current scheme-level eligibility, benefit amount and application window are not established here.';
    const sourceNote = s.cycle + '. Official issuer sources reviewed ' + d.retrievedOn + '. ' + statement;
    const detailsHtml = '<p><strong>' + escapeHtml(s.cycle) + '</strong> · ' + escapeHtml(s.region) + '.</p>'
        + '<p>' + escapeHtml(s.overview) + '</p>'
        + '<h3>Application notice and cycle context</h3><p>' + escapeHtml(s.notice) + '</p>'
        + '<h3>Official evidence</h3><ul><li>' + link(s.sourceUrl, 'Issuer programme reference') + '</li>'
        + s.sources.map((url, index) => '<li>' + link(url, 'Issuer notice or reference ' + (index + 1)) + '</li>').join('') + '</ul>'
        + '<p>Reviewed ' + d.retrievedOn + '. ' + escapeHtml(statement) + ' Check the exact current course, institution and applicant conditions directly before relying on this reference.</p>';
    return {
        name: s.name, slug: s.slug, provider: s.provider, providerType: 'Government',
        description: s.region + ' · ' + s.cycle + '. Official programme reference; check current scheme rules and dates.',
        detailsHtml,
        eligibilityHtml: '<p>' + escapeHtml(statement) + ' Read the ' + link(s.sourceUrl, 'issuer information') + ' and its latest notices.</p>',
        benefitType: 'Other',
        sourceUrl: s.sourceUrl, sourceRetrievedAt: new Date(d.retrievedOn + 'T00:00:00+05:30'), sourceNote,
        applicationUrl: s.portal,
        targetLevels: [], targetCourses: [], targetCategories: [], targetStates: [],
        documentsRequired: [], faqs: [],
        isFeatured: false, viewCount: 0, status: 'published', isDeleted: false,
    };
}
type Row = WithId<Document>;
export type Cohort2Plan = {
    database: string; datasetSha: string; existingSha: string;
    changes: Row[]; warnings: string[];
};
export function buildCohort2Plan(database: string, data: Cohort2, rows: Row[]): Cohort2Plan {
    const changes: Row[] = [], warnings: string[] = [];
    const existing = [...rows].sort((a, b) => String(a._id).localeCompare(String(b._id)));
    for (const s of data.schemes) {
        const fields = fieldsFor(s, data);
        const id = new ObjectId(hash('official-scholarship-cohort2|' + s.slug).slice(0, 24));
        const identities = new Set([s.slug, s.name, ...s.aliases].map(normalize));
        const matches = existing.filter(row => identities.has(normalize(row.name)) || identities.has(normalize(row.slug))
            || row.sourceUrl === s.sourceUrl || String(row._id) === String(id));
        // Never modify an existing published, draft, archived, deleted or
        // operator-edited record, including one previously imported.
        if (matches.length) {
            const match = matches[0]!;
            if (matches.length === 1 && String(match._id) === String(id)
                && Object.entries(fields).every(([key, value]) => key === 'viewCount' || same(match[key], value))) continue;
            warnings.push(s.slug + ': existing identity/alias/source/id collision; retained without edits');
            continue;
        }
        changes.push({ _id: id, ...fields });
    }
    return { database, datasetSha: hash(JSON.stringify(data)), existingSha: hash(ejson(existing)), changes, warnings };
}
export const cohort2PlanHash = (plan: Cohort2Plan) => hash(ejson(plan));
export function writeVerifiedBackup(plan: Cohort2Plan, absolute: string, existing: Row[]): void {
    if (!isAbsolute(absolute)) throw new Error('Backup must be an absolute path');
    const relativePath = relative(resolve(process.cwd()), resolve(absolute));
    if (!relativePath || (!relativePath.startsWith('..' + sep) && !isAbsolute(relativePath))) throw new Error('Backup must be outside the repository');
    const rows = [...existing].sort((a, b) => String(a._id).localeCompare(String(b._id)));
    if (hash(ejson(rows)) !== plan.existingSha) throw new Error('Backup snapshot drift');
    const text = ejson({ plan, existing: rows });
    const fd = openSync(absolute, 'wx', 0o600);
    try { writeFileSync(fd, text, 'utf8'); fsyncSync(fd); } finally { closeSync(fd); }
    const actual = readFileSync(absolute, 'utf8');
    if (hash(actual) !== hash(text) || ejson(BSON.EJSON.parse(actual, { relaxed: false })) !== text) throw new Error('Backup verification failed');
    console.log('Verified private backup SHA-256:', hash(actual));
}
const data = validateCohort2(manifest);
async function snapshot(db: Db, session?: ClientSession) {
    const existing = await db.collection('scholarships').find({}, { session }).sort({ _id: 1 }).toArray();
    return { existing, plan: buildCohort2Plan(db.databaseName, data, existing) };
}
function summary(plan: Cohort2Plan) {
    return { database: plan.database, datasetSha: plan.datasetSha, reviewedPlanSha: cohort2PlanHash(plan), insertions: plan.changes.map(c => ({ slug: c.slug, sourceUrl: c.sourceUrl })), warnings: plan.warnings };
}
export async function runCohort2(db: Db, client: Pick<MongoClient, 'withSession'>, options: { apply?: boolean; expectPlanSha?: string; backup?: string }) {
    const firstSnapshot = await snapshot(db);
    const { plan } = firstSnapshot;
    console.log(JSON.stringify({ mode: options.apply ? 'apply' : 'dry-run', ...summary(plan) }, null, 2));
    if (!options.apply) return plan;
    if (!options.expectPlanSha || cohort2PlanHash(plan) !== options.expectPlanSha || !options.backup) throw new Error('Plan drift or missing approved digest/backup; no mutation');
    if (!plan.changes.length) return plan;
    // Collection uniqueness should already exist; never create/repair indexes as part of import.
    const indexes = await db.collection('scholarships').indexes();
    if (!indexes.some(i => i.unique === true && i.key.slug === 1 && Object.keys(i.key).length === 1)) throw new Error('Unique scholarship slug index required');
    writeVerifiedBackup(plan, options.backup, firstSnapshot.existing);
    await client.withSession(session => session.withTransaction(async () => {
        const live = await snapshot(db, session);
        if (cohort2PlanHash(live.plan) !== options.expectPlanSha) throw new Error('Plan drift after backup; abort');
        for (const document of live.plan.changes) {
            const now = new Date();
            const inserted = await db.collection('scholarships').insertOne({ ...document, publishedAt: now, createdAt: now, updatedAt: now }, { session });
            if (!inserted.acknowledged) throw new Error('Insert not acknowledged');
        }
    }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, readPreference: 'primary' }));
    const after = await snapshot(db);
    for (const expected of plan.changes) {
        const actual = after.existing.find(row => String(row._id) === String(expected._id));
        if (!actual || !Object.entries(expected).every(([key, value]) => key === 'viewCount' || same(actual[key], value))) throw new Error('Post-commit verification failed; inspect verified backup');
        for (const unsupported of ['amountMin', 'amountMax', 'amountNote', 'applicationStart', 'applicationDeadline', 'maxFamilyIncome', 'minPercentage', 'genderRestriction']) {
            if (actual[unsupported] !== undefined) throw new Error('Unexpected unsupported structured claim: ' + unsupported);
        }
    }
    console.log(JSON.stringify({ committed: true, verified: plan.changes.length, after: summary(after.plan) }, null, 2));
    return after.plan;
}
async function main() {
    const args = process.argv.slice(2);
    if (args.length === 1 && args[0] === '--validate-only') {
        console.log(JSON.stringify({ valid: true, schemes: data.schemes.length, datasetSha: hash(JSON.stringify(data)) }));
        return;
    }
    const options = new Map<string, string | true>();
    for (let i = 0; i < args.length; i++) {
        const flag = args[i]!;
        if (!['--database', '--apply', '--expect-plan-sha', '--backup'].includes(flag) || options.has(flag)) throw new Error('Unknown or duplicate option');
        if (flag === '--apply') { options.set(flag, true); continue; }
        const value = args[++i]; if (!value || value.startsWith('--')) throw new Error('Missing argument: ' + flag);
        options.set(flag, value);
    }
    const database = options.get('--database'), apply = options.has('--apply'), expect = options.get('--expect-plan-sha'), backup = options.get('--backup');
    if (typeof database !== 'string' || !/^[\w-]+$/.test(database)) throw new Error('Explicit --database required');
    if (apply && (typeof expect !== 'string' || !/^[a-f0-9]{64}$/.test(expect) || typeof backup !== 'string')) throw new Error('--apply requires --expect-plan-sha and --backup');
    await import('@/db/load-script-env');
    if (!process.env.MONGODB_URI) throw new Error('Secure MONGODB_URI required');
    const client = new MongoClient(process.env.MONGODB_URI, { maxPoolSize: 2, serverSelectionTimeoutMS: 10000 });
    try { await client.connect(); await runCohort2(client.db(database), client, { apply, expectPlanSha: typeof expect === 'string' ? expect : undefined, backup: typeof backup === 'string' ? backup : undefined }); }
    finally { await client.close(); }
}
if (process.argv[1]?.endsWith('import-official-scholarships-cohort2.ts')) main().catch(error => {
    console.error('Cohort2 stopped:', error instanceof Error ? error.message.replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi, '[redacted URI]') : 'unexpected error');
    process.exitCode = 1;
});
