/* eslint-disable no-console */
import { MongoClient, BSON, type Db, type Document, type Filter, type ClientSession, type AnyBulkWriteOperation, type WithId } from 'mongodb';
import { createHash } from 'node:crypto';
import { readFileSync, openSync, writeFileSync, fsyncSync, closeSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';
import { DEMO_DATA_NOTICE } from '@/config/constants';
import { DEMO_REVIEW_TEMPLATES } from '@/config/demo-reviews';
import { COLLEGE_SEEDS } from '@/db/seeds/data/college.data';
import { SCHOLARSHIP_SEEDS } from '@/db/seeds/data/finance.data';
import { COUNSELLOR_SEEDS } from '@/db/seeds/data/people-content.data';
import { slugify } from '@/lib/utils';

type Row = WithId<Document>;
type Change = { collection: string; reason: string; before: Row; kind: 'delete' }
    | { collection: string; reason: string; before: Row; kind: 'update'; set: Document; unset: string[] };
type Plan = { database: string; removeUnreferencedDemoCounsellors: boolean; changes: Change[]; warnings: Record<string, number> };
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const ejson = (v: unknown) => BSON.EJSON.stringify(v, { relaxed: false });
const same = (a: unknown, b: unknown) => a === undefined || b === undefined ? a === b : ejson(a) === ejson(b);
const sameOptional = (a: unknown, b: unknown) => a == null && b == null || same(a, b);
const html = (parts: string[]) => parts.map((p) => p.startsWith('<') ? p : `<p>${p}</p>`).join('');
const notice = DEMO_DATA_NOTICE;
const colSeeds = new Map(COLLEGE_SEEDS.map((s) => [slugify(`${s.name} ${s.citySlug}`), s]));
const scholarships = new Map(SCHOLARSHIP_SEEDS.map((s) => [s.slug, s]));
const counsellors = new Map(COUNSELLOR_SEEDS.map((s) => [s.slug, s]));

export function isExactDemoCollegeIdentity(row: Document): boolean {
    const seed = colSeeds.get(row.collegeSlug);
    return !!seed && row.collegeName === seed.name;
}

/**
 * The historical seeded reviews were written with email_verified even
 * though no submitting email or account existed. Commit
 * 2bc492fccbc36bcde455d421aa4218820ed72c72 changed the seeder to unverified.
 * Either status is permitted ONLY with the full fixture fingerprint.
 */
const sameGeneratedNumber = (actual: unknown, expected: number) => typeof actual === 'number' && Number.isFinite(actual) && Math.abs(actual - expected) < 1e-10;
export function isLegacyDemoReview(row: Document): boolean {
    if (!isExactDemoCollegeIdentity(row) || row.user != null || row.email != null || row.ipHash != null
        || !['email_verified','unverified'].includes(row.verificationStatus)) return false;
    return DEMO_REVIEW_TEMPLATES.some((t, index) =>
        row.authorName === t.authorName && row.title === t.title && row.reviewText === t.text
        && row.pros === t.pros && row.cons === t.cons && row.isAnonymous === (index === 2)
        && sameGeneratedNumber(row.ratings?.overall, t.rating)
        && sameGeneratedNumber(row.ratings?.placement, Math.min(5, t.rating - 0.1))
        && sameGeneratedNumber(row.ratings?.faculty, Math.min(5, t.rating + 0.2))
        && sameGeneratedNumber(row.ratings?.infrastructure, Math.min(5, t.rating - 0.2))
        && sameGeneratedNumber(row.ratings?.campusLife, Math.min(5, t.rating + 0.1))
        && sameGeneratedNumber(row.ratings?.valueForMoney, Math.min(5, t.rating)));
}

export function exactScholarshipEligibility(seed: typeof SCHOLARSHIP_SEEDS[number]) {
    return html([`<ul>${[
        seed.minPercentage ? `<li>Minimum ${seed.minPercentage}% in the qualifying examination</li>` : '',
        seed.maxFamilyIncome ? `<li>Annual family income up to ₹${seed.maxFamilyIncome.toLocaleString('en-IN')}</li>` : '',
        `<li>Applicable categories: ${seed.targetCategories.join(', ')}</li>`,
        `<li>Applicable levels: ${seed.targetLevels.join(', ')}</li>`,
    ].filter(Boolean).join('')}</ul>`]);
}
const seedScholarshipDocuments = ['Income certificate','Caste / category certificate (if applicable)','Latest marksheet','Admission proof','Bank account details'];

/**
 * This narrower second-pass predicate requires the original independent
 * source and identity facts. Known exact-date formula matching is not a
 * prerequisite: a seed run performed months before the record's updatedAt
 * is still conclusively demo if every original substantive field and
 * explicit placeholder/source marker survives. Never touch real links,
 * live AICTE replacements, edited eligibility, or amount overrides.
 */
export function hasGeneratedScholarshipWindow(start: unknown, end: unknown): boolean {
    if (!(start instanceof Date) || !(end instanceof Date) || !Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) return false;
    const diff = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth();
    return start.getUTCDate() === 1 && end.getUTCDate() === 28 && diff === 2;
}
export function isOriginalDemoScholarship(row: Document, courseSlugsById: ReadonlyMap<string,string>): boolean {
    const seed = scholarships.get(row.slug);
    if (!seed || ['pragati-scholarship-girls','saksham-scholarship'].includes(row.slug)) return false;
    const exactDetails = html([
        `${seed.name} is offered by ${seed.provider}. The benefit is provided as ${seed.benefitType.toLowerCase()}.`,
        `<strong>${notice}</strong>`,
    ]);
    const linkedCourses = Array.isArray(row.targetCourses) ? row.targetCourses.map((id: unknown) => courseSlugsById.get(String(id))) : [];
    if (linkedCourses.some((v: unknown) => v === undefined)) return false;
    return row.name === seed.name && row.provider === seed.provider && seed.provider.endsWith(' (demo)')
        && row.providerType === seed.providerType && row.applicationUrl === 'https://example.org/apply'
        && row.detailsHtml === exactDetails && row.eligibilityHtml === exactScholarshipEligibility(seed)
        && row.description === `${seed.name} supports eligible students with ${seed.benefitType.toLowerCase()} assistance.`
        && row.benefitType === seed.benefitType
        && sameOptional(row.amountMin, seed.amountMin) && sameOptional(row.amountMax, seed.amountMax)
        && sameOptional(row.minPercentage, seed.minPercentage) && sameOptional(row.maxFamilyIncome, seed.maxFamilyIncome)
        && same(row.targetLevels, seed.targetLevels) && same(row.targetCategories, seed.targetCategories)
        && same([...linkedCourses].sort(), [...(seed.courseSlugs ?? [])].sort())
        && same(row.documentsRequired, seedScholarshipDocuments) && hasGeneratedScholarshipWindow(row.applicationStart, row.applicationDeadline)
        && !row.amountNote && !row.genderRestriction && !(row.targetStates ?? []).length
        && !(row.faqs ?? []).length && !row.logo?.url;
}

type Counts = {
    states: Map<string, number>; cities: Map<string, number>; categories: Map<string, number>;
    courses: Map<string, number>; exams: Map<string, number>; categoryCourses: Map<string, number>;
};
const countInc = (map: Map<string, number>, id: unknown) => {
    if (id == null || String(id) === '') return;
    const key = String(id);
    map.set(key, (map.get(key) ?? 0) + 1);
};
const countDistinct = (map: Map<string, number>, ids: unknown) => {
    if (Array.isArray(ids)) for (const id of new Set(ids.filter((v) => v != null).map(String))) countInc(map, id);
};
const publicCollege = (row: Document) => row.status === 'published' && row.isDeleted !== true
    && row.dataSourceNote !== notice;
const publicCourse = (row: Document) => row.status === 'published' && row.isDeleted !== true;
/** Public denormalized counts are recomputed from actual source rows, never decremented heuristically. */
export function computeCatalogCounts(colleges: readonly Document[], courses: readonly Document[]): Counts {
    const result: Counts = {
        states: new Map(), cities: new Map(), categories: new Map(), courses: new Map(), exams: new Map(), categoryCourses: new Map(),
    };
    for (const row of colleges) {
        if (!publicCollege(row)) continue;
        countInc(result.states, row.state);
        countInc(result.cities, row.city);
        countDistinct(result.categories, row.categories);
        countDistinct(result.courses, row.courses);
        countDistinct(result.exams, row.examsAccepted);
    }
    for (const row of courses) if (publicCourse(row)) countInc(result.categoryCourses, row.category);
    return result;
}

async function makePlan(db: Db, removeUnreferencedDemoCounsellors: boolean, session?: ClientSession): Promise<Plan> {
    const changes: Change[] = [];
    const warnings: Record<string, number> = {};
    const warn = (key: string, n = 1) => { warnings[key] = (warnings[key] ?? 0) + n; };
    const rows = (name: string, query: Filter<Document> = {}) => db.collection(name).find(query, { session }).sort({ _id: 1 }).toArray();
    const remove = (collection: string, before: Row, reason: string) => changes.push({ collection, before, kind: 'delete', reason });
    const updateCount = (collection: string, before: Row, counts: Document) => {
        const set: Document = {};
        for (const [key, value] of Object.entries(counts)) if (before[key] !== value) set[key] = value;
        if (Object.keys(set).length) changes.push({ collection, before, kind: 'update', set, unset: [], reason: 'recalculate from actual published non-demo source records' });
    };

    // Read only public/editorial catalog documents and candidate review fields.
    // Do not scan real accounts, leads, bookings, payment, or operational collections.
    const colleges = await rows('colleges', { isDeleted: { $ne: true } });
    const courses = await rows('courses', { isDeleted: { $ne: true } });
    const existingCollegeIds = new Set(colleges.map((row) => String(row._id)));
    const liveSlugs = new Set(colleges.filter(publicCollege).map((row) => row.slug));
    for (const row of await rows('reviews', {
        collegeSlug: { $in: [...colSeeds.keys()] },
        $or: DEMO_REVIEW_TEMPLATES.map((t) => ({ authorName: t.authorName, title: t.title, reviewText: t.text })),
        user: null, email: null, ipHash: null,
    })) {
        if (!isLegacyDemoReview(row)) { warn('review not conclusively original seed; retained'); continue; }
        // The cleanup is intended after removal of the fictional parents.
        // A current real or surviving college relationship may have been
        // curated after the original fixture; do not sever that.
        if (existingCollegeIds.has(String(row.college)) || liveSlugs.has(row.collegeSlug)) {
            warn('legacy demo review still points at a surviving catalogue identity; retained'); continue;
        }
        remove('reviews', row, 'legacy exact seed template/multiple generated rating components, now orphaned from deleted fictitious institute, no user/email/ipHash');
    }

    const courseSlugsById = new Map(courses.map((row) => [String(row._id), String(row.slug)]));
    for (const row of await rows('scholarships', { slug: { $in: [...scholarships.keys()] }, applicationUrl: 'https://example.org/apply' })) {
        if (isOriginalDemoScholarship(row, courseSlugsById)) remove('scholarships', row, 'unchanged explicitly demo-only scholarship identity, terms, eligibility, canonical body, placeholder link and no editorial source/override');
        else warn('scholarship not conclusively original seed or has editorial changes; retained');
    }

    // First pass scrubbed these genuine schemes to the exact public NSP
    // portal and known safe copy. Live audit confirmed the old generated
    // Sep 1 / Nov 28 dates were still stored; no 2026 deadline inference.
    for (const row of await rows('scholarships', { slug: { $in: ['pragati-scholarship-girls','saksham-scholarship'] }, provider: 'AICTE', applicationUrl: 'https://scholarships.gov.in/All-Scholarships' })) {
        const seed = scholarships.get(row.slug);
        if (!seed || row.name !== seed.name || row.detailsHtml !== '<p>Check the National Scholarship Portal for current academic-year guidelines, eligibility, benefit amount and dates.</p>'
            || row.description !== `${row.name}. Official scheme information is available on the National Scholarship Portal.`) {
            warn('AICTE listing has independent editorial changes; retained'); continue;
        }
        const unset: string[] = [];
        const set: Document = {};
        const day = (v: unknown) => v instanceof Date && Number.isFinite(v.getTime()) ? v.toISOString().slice(0,10) : '';
        if (day(row.applicationStart) === '2026-09-01' && day(row.applicationDeadline) === '2026-11-28') unset.push('applicationStart','applicationDeadline');
        else if (row.applicationStart || row.applicationDeadline) warn('AICTE date pair differs from live-confirmed demo window; retained');
        for (const field of ['amountMin','amountMax','minPercentage','maxFamilyIncome'] as const) {
            if (row[field] != null && same(row[field], seed[field])) unset.push(field);
        }
        if (same(row.targetCategories, seed.targetCategories)) set.targetCategories = [];
        if (same(row.targetLevels, seed.targetLevels)) set.targetLevels = [];
        if (same(row.documentsRequired, seedScholarshipDocuments)) set.documentsRequired = [];
        if (row.eligibilityHtml === exactScholarshipEligibility(seed)) unset.push('eligibilityHtml');
        const linked = Array.isArray(row.targetCourses) ? row.targetCourses.map((id: unknown) => courseSlugsById.get(String(id))) : [];
        if (!linked.includes(undefined) && same([...linked].sort(), [...(seed.courseSlugs ?? [])].sort()) && linked.length) set.targetCourses = [];
        if (row.isFeatured && seed.featured) set.isFeatured = false;
        if (Object.keys(set).length || unset.length) changes.push({ collection:'scholarships', before:row, kind:'update', set, unset, reason:'remove live-confirmed legacy demo date pair and exact residual seed eligibility fields from now-official AICTE scheme identity' });
    }

    const disabled = await rows('counsellors', { slug: { $in: [...counsellors.keys()] }, status: 'inactive', bio: 'Profile pending verification.', isAcceptingLeads: false, isFeatured: false });
    for (const row of disabled) {
        const seed = counsellors.get(row.slug);
        if (!seed || row.name !== seed.name || row.email !== seed.email || row.designation !== seed.designation
            || row.user != null || (row.availability ?? []).length !== 0 || row.rating != null
            || row.experienceYears != null || (row.qualifications ?? []).length) {
            warn('disabled counsellor not fully confirmed as scrubbed original fixture; retained'); continue;
        }
        if (!removeUnreferencedDemoCounsellors) { warn('confirmed disabled demo counsellor retained; opt-in required'); continue; }
        const refs: [string, Filter<Document>][] = [
            ['users', { counsellorProfile: row._id }],
            ['leads', { $or: [{ assignedTo: row._id }, { assignedToName: row.name }] }],
            ['counsellingbookings', { $or: [{ counsellor: row._id }, { counsellorName: row.name }] }],
            ['leadactivities', { actorName: row.name }],
            ['auditlogs', { $or: [{ entityId: String(row._id) }, { actorName: row.name }] }],
            ['analyticsevents', { entityId: row._id }],
            ['notifications', { $or: [
                { 'payload.counsellorId': { $in: [row._id, String(row._id), row.slug] } },
                { 'payload.counsellor': { $in: [row._id, String(row._id), row.slug] } },
            ] }],
            ['homepagesections', { $or: [
                { 'config.counsellorIds': { $in: [row._id, String(row._id), row.slug] } },
                { 'config.counsellorSlugs': row.slug },
                { 'draftConfig.counsellorSlugs': row.slug },
                { 'config.selectedIds': { $in: [row._id, String(row._id), row.slug] } },
                { 'config.ids': { $in: [row._id, String(row._id), row.slug] } },
                { 'config.items.id': { $in: [row._id, String(row._id), row.slug] } },
            ] }],
        ];
        let referenced = false;
        for (const [name, filter] of refs) {
            if (await db.collection(name).countDocuments(filter, { session })) {
                warn(`disabled demo counsellor retained; historical or editorial reference in ${name}`);
                referenced = true;
            }
        }
        // Only count exact reverse references on users.counsellorProfile;
        // no authentication record is loaded, exposed or modified.
        if (!referenced) remove('counsellors',row,'exact first-pass scrubbed seed identity with no user link, no lead/booking/notification/audit/analytics or known homepage references');
    }

    const counts = computeCatalogCounts(colleges, courses);
    const n = (map: Map<string, number>, row: Row) => map.get(String(row._id)) ?? 0;
    for (const row of await rows('states', { isDeleted: { $ne: true } })) updateCount('states', row, { collegeCount: n(counts.states, row) });
    for (const row of await rows('cities', { isDeleted: { $ne: true } })) updateCount('cities', row, { collegeCount: n(counts.cities, row) });
    for (const row of await rows('coursecategories', { isDeleted: { $ne: true } })) updateCount('coursecategories', row, { collegeCount: n(counts.categories, row), courseCount: n(counts.categoryCourses, row) });
    for (const row of courses) updateCount('courses', row, { collegeCount: n(counts.courses, row) });
    for (const row of await rows('exams', { isDeleted: { $ne: true } })) updateCount('exams', row, { acceptedByCollegeCount: n(counts.exams, row) });
    const excluded = colleges.filter((r) => r.status === 'published' && r.dataSourceNote === notice).length;
    if (excluded) warn('published explicit demo colleges excluded from all counts; separate cleanup required', excluded);
    changes.sort((a,b) => a.collection.localeCompare(b.collection) || String(a.before._id).localeCompare(String(b.before._id)));
    return { database: db.databaseName, removeUnreferencedDemoCounsellors, changes, warnings };
}
export const followupPlanHash = (plan: Plan) => hash(ejson(plan));
function summary(plan: Plan) {
    const counts: Record<string, { delete: number; update: number }> = {};
    for (const c of plan.changes) {
        const count = counts[c.collection] ??= { delete: 0, update: 0 };
        count[c.kind]++;
    }
    return { database: plan.database, removeUnreferencedDemoCounsellors: plan.removeUnreferencedDemoCounsellors, sha256: followupPlanHash(plan), plannedDocuments: plan.changes.length, counts, warnings: plan.warnings };
}
function writeVerifiedBackup(plan: Plan, path: string) {
    if (!isAbsolute(path)) throw new Error('Backup path must be absolute.');
    const location = relative(resolve(process.cwd()), resolve(path));
    if (location === '' || (!location.startsWith('..') && !isAbsolute(location))) throw new Error('Backup must be stored outside the repository.');
    const data = ejson(plan);
    const fd = openSync(path, 'wx', 0o600);
    try { writeFileSync(fd, data, 'utf8'); fsyncSync(fd); } finally { closeSync(fd); }
    const readback = readFileSync(path, 'utf8');
    if (hash(data) !== hash(readback)) throw new Error('Backup SHA verification failed.');
    const parsed = BSON.EJSON.parse(readback, { relaxed: false }) as Plan;
    if (parsed.database !== plan.database || parsed.changes.length !== plan.changes.length) throw new Error('Backup structure verification failed.');
    for (let i=0; i<plan.changes.length; i++) if (!same(parsed.changes[i]?.before._id, plan.changes[i]?.before._id)) throw new Error('Backup ID verification failed.');
    console.log('Verified private BSON backup SHA-256:', hash(readback));
}
async function applyPlan(db: Db, plan: Plan, session: ClientSession) {
    const groups = new Map<string, Change[]>();
    for (const c of plan.changes) {
        const list = groups.get(c.collection) ?? [];
        list.push(c);
        groups.set(c.collection, list);
    }
    for (const [collection, list] of groups) {
        for (let start=0; start<list.length; start+=250) {
            const chunk = list.slice(start,start+250);
            const operations: AnyBulkWriteOperation<Document>[] = chunk.map((c) => c.kind === 'delete'
                ? { deleteOne: { filter: { _id: c.before._id } } }
                : { updateOne: { filter: { _id: c.before._id }, update: {
                    ...(Object.keys(c.set).length ? { $set: c.set } : {}),
                    ...(c.unset.length ? { $unset: Object.fromEntries(c.unset.map((field)=>[field,''])) } : {}),
                } } });
            // Recount-only writes deliberately avoid updatedAt; this does not
            // change editorial content or sitemap last-modified timestamps.
            const result = await db.collection(collection).bulkWrite(operations, { ordered: true, session });
            if (result.deletedCount !== chunk.filter((c) => c.kind === 'delete').length
                || result.matchedCount !== chunk.filter((c) => c.kind === 'update').length) throw new Error(`Write count mismatch in ${collection}; aborting transaction.`);
        }
    }
}
async function main() {
    const args = process.argv.slice(2);
    const allowed = new Set(['--database','--apply','--expect-plan-sha','--backup','--remove-unreferenced-demo-counsellors']);
    for (let i=0;i<args.length;i++) {
        const flag = args[i]!;
        if (!allowed.has(flag)) throw new Error(`Unknown argument ${flag}`);
        if (flag !== '--apply' && flag !== '--remove-unreferenced-demo-counsellors') { if (!args[i+1] || args[i+1]!.startsWith('--')) throw new Error(`Missing value for ${flag}`); i++; }
    }
    const option = (key: string) => { const i=args.indexOf(key); return i<0 ? undefined : args[i+1]; };
    const database=option('--database'), apply=args.includes('--apply'), expected=option('--expect-plan-sha'), backup=option('--backup');
    const removeUnreferencedDemoCounsellors = args.includes('--remove-unreferenced-demo-counsellors');
    if (!database || !/^[\w-]+$/.test(database)) throw new Error('Explicit --database <database-name> is required.');
    if (apply && (!expected || !/^[a-f0-9]{64}$/.test(expected) || !backup)) throw new Error('--apply requires a separately reviewed dry-run SHA and new absolute --backup path.');
    await import('@/db/load-script-env');
    const uri=process.env.MONGODB_URI;
    if (!uri) throw new Error('MONGODB_URI required; use the secure environment.');
    const client=new MongoClient(uri,{serverSelectionTimeoutMS:10000,maxPoolSize:2});
    try {
        await client.connect();
        const db=client.db(database);
        const plan=await makePlan(db, removeUnreferencedDemoCounsellors);
        console.log(JSON.stringify({mode:apply?'apply':'dry-run', ...summary(plan)},null,2));
        if (!apply) return;
        if (followupPlanHash(plan)!==expected) throw new Error('Plan changed since preview; no mutation.');
        if (!plan.changes.length) return;
        writeVerifiedBackup(plan,backup!);
        await client.withSession((session) => session.withTransaction(async () => {
            const live=await makePlan(db, removeUnreferencedDemoCounsellors, session);
            if(followupPlanHash(live)!==expected) throw new Error('Plan drift after backup; transaction aborted.');
            await applyPlan(db,live,session);
        },{readConcern:{level:'snapshot'},writeConcern:{w:'majority'},readPreference:'primary'}));
        console.log(JSON.stringify({committed:true,after:summary(await makePlan(db, removeUnreferencedDemoCounsellors))},null,2));
    } finally { await client.close(); }
}
if(process.argv[1]?.endsWith('cleanup-demo-followup.ts')) main().catch((error:unknown)=>{
    console.error('Follow-up stopped:',error instanceof Error?error.message.replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi,'[redacted URI]'):'unexpected error');
    process.exitCode=1;
});
