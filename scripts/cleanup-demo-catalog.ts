/* eslint-disable no-console */
import { MongoClient, BSON, type Db, type Document, type Filter, type ClientSession, type AnyBulkWriteOperation, type WithId } from 'mongodb';
import { createHash } from 'node:crypto';
import { readFileSync, openSync, writeFileSync, fsyncSync, closeSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';
import { DEMO_DATA_NOTICE } from '@/config/constants';
import { COLLEGE_SEEDS } from '@/db/seeds/data/college.data';
import { COURSE_SEEDS } from '@/db/seeds/data/course.data';
import { EXAM_SEEDS, EXAM_DATE_EVENTS } from '@/db/seeds/data/exam.data';
import { SCHOLARSHIP_SEEDS, LOAN_PROVIDER_SEEDS } from '@/db/seeds/data/finance.data';
import { ARTICLE_SEEDS, COUNSELLOR_SEEDS } from '@/db/seeds/data/people-content.data';
import { STATE_SEEDS } from '@/db/seeds/data/geo.data';
import { demoReviewExclusions } from '@/config/demo-reviews';
import { NEWS_SEED_FINGERPRINTS } from '@/config/demo-news';
import { slugify } from '@/lib/utils';

type Row = WithId<Document>;
type Change = { collection: string; reason: string; before: Row; kind: 'delete' }
    | { collection: string; reason: string; before: Row; kind: 'update'; set: Document; unset: string[] };
type Plan = { database: string; includeConfirmedDemoOperations: boolean; changes: Change[]; warnings: Record<string, number> };
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const ejson = (value: unknown) => BSON.EJSON.stringify(value, { relaxed: false });
const same = (a: unknown, b: unknown) => a === undefined || b === undefined ? a === b : ejson(a) === ejson(b);
const html = (parts: string[]) => parts.map((p) => p.startsWith('<') ? p : `<p>${p}</p>`).join('');
const notice = DEMO_DATA_NOTICE;
const colSeeds = new Map(COLLEGE_SEEDS.map((s) => [slugify(`${s.name} ${s.citySlug}`), s]));
const examSeeds = new Map(EXAM_SEEDS.map((s) => [s.slug, s]));
const courseSeeds = new Map(COURSE_SEEDS.map((s) => [s.slug, s]));
const scholarshipSeeds = new Map(SCHOLARSHIP_SEEDS.map((s) => [s.slug, s]));
const loanSeeds = new Map(LOAN_PROVIDER_SEEDS.map((s) => [s.slug, s]));
const articleSeeds = new Map(ARTICLE_SEEDS.map((s) => [slugify(s.title), s]));
const counsellorSeeds = new Map(COUNSELLOR_SEEDS.map((s) => [s.slug, s]));

export const verifiedExamPortals: Record<string, string> = {
    'jee-main': 'https://jeemain.nta.nic.in/',
    'jee-advanced': 'https://jeeadv.ac.in/',
    'neet-ug': 'https://neet.nta.nic.in/',
    'neet-pg': 'https://www.natboard.edu.in/viewnbeexam?exam=neetpg',
    'cuet-ug': 'https://cuet.nta.nic.in/',
    cat: 'https://iimcat.ac.in/',
    clat: 'https://consortiumofnlus.ac.in/',
    bitsat: 'https://admissions.bits-pilani.ac.in/',
    nimcet: 'https://nimcet.admissions.nic.in/',
    gpat: 'https://natboard.edu.in/viewnbeexam?exam=gpat',
};

export function isExactDemoCollege(row: Document): boolean {
    const seed = colSeeds.get(row.slug);
    return !!seed && row.name === seed.name && row.dataSourceNote === notice;
}
export function isExactDemoDataset(row: Document): boolean {
    return row.sourceNote === notice && typeof row.sourceFileName === 'string'
        && /-demo\.csv$/.test(row.sourceFileName);
}
export function isExactDemoExam(row: Document): boolean {
    const seed = examSeeds.get(row.slug);
    return !!seed && row.name === seed.name && row.officialWebsite === 'https://example.org'
        && row.overviewHtml === html([
            `${seed.name} (${seed.shortName}) is conducted by ${seed.conductingBody} for admission to ${seed.category.toLowerCase()} programmes across India.`,
            `This page collects the exam pattern, eligibility, important dates, syllabus outline and counselling process in one place. ${notice}`,
        ]);
}
export function seedDateMatches(value: unknown, anchors: unknown[], offset: number, day: number): boolean {
    if (!(value instanceof Date) || !Number.isFinite(value.getTime())) return false;
    // The original generator uses the server clock and 10:00 local time.
    // Accept only byte-equivalent dates produced under UTC or India time from
    // immutable seed creation / observed update timestamp, not just a month or year.
    for (const anchor of anchors) {
        if (!(anchor instanceof Date) || !Number.isFinite(anchor.getTime())) continue;
        for (const zone of [0, 330]) {
            const shifted = new Date(anchor.getTime() + zone * 60000);
            shifted.setUTCMonth(shifted.getUTCMonth() + offset, day);
            shifted.setUTCHours(10, 0, 0, 0);
            if (shifted.getTime() - zone * 60000 === value.getTime()) return true;
        }
    }
    return false;
}

function exactArticleBody(seed: typeof ARTICLE_SEEDS[number]) {
    return html([
        '<h2 id="overview">Overview</h2>', seed.excerpt,
        '<h2 id="what-matters">What actually matters</h2>',
        'Start with the constraints you cannot change — budget, location and eligibility — and only then compare the options that remain. Most poor decisions come from comparing on a single metric.',
        '<ul><li>Confirm approval and affiliation before anything else</li><li>Compare total cost of attendance, not just tuition</li><li>Read the placement report line by line</li><li>Talk to at least two current students</li></ul>',
        '<h2 id="step-by-step">Step by step</h2>',
        '<ol><li>List your non-negotiables</li><li>Shortlist 8–10 realistic options</li><li>Rank them on fee, outcome and fit</li><li>Validate with a counsellor before locking choices</li></ol>',
        '<h2 id="common-mistakes">Common mistakes</h2>',
        'Choosing a college purely on brand recall, ignoring the fee refund policy, and skipping the document checklist are the three most expensive mistakes we see every admission season.',
        '<h2 id="next-steps">Next steps</h2>',
        'Use the college predictor for a probability band, shortlist with the comparison tool, then book a free counselling session to review your final list.',
        `<p><em>${notice}</em></p>`,
    ]);
}
export function isExactDemoResource(row: Document): boolean {
    const desc = typeof row.description === 'string' ? row.description : '';
    const name = typeof row.relatedExamName === 'string' ? row.relatedExamName : '';
    const exam = EXAM_SEEDS.slice(0, 8).some((seed) => seed.shortName === name);
    if (row.externalUrl && row.externalUrl !== 'https://meet.example.com/admission-sathi-demo-webinar') return false;
    if (row.videoUrl || (row.fileUrl && !['/resources/sample-paper.pdf', '/resources/sample-ebook.pdf'].includes(row.fileUrl))) return false;
    if (row.type === 'previous_year_paper') return exam && row.fileUrl === '/resources/sample-paper.pdf'
        && row.title === `${name} ${row.year} Question Paper with Answer Key`
        && desc === `Complete ${name} ${row.year} question paper with the official answer key. Demonstration record.`;
    if (row.type === 'mock_test') return exam && row.title === `${name} Full-Length Mock Test`
        && desc === `Timed ${name} mock test matching the latest pattern. Demonstration record.`
        && row.durationMinutes === 180 && row.questionCount === 90 && !row.contentHtml;
    if (row.type === 'guide') return exam && row.title === `${name} Syllabus & Preparation Guide`
        && desc === `Topic-wise ${name} syllabus with a week-by-week preparation plan.`
        && row.contentHtml === '<p>This guide breaks the syllabus into weekly targets with revision checkpoints and mock test cadence.</p>';
    if (row.type === 'ebook') return row.fileUrl === '/resources/sample-ebook.pdf'
        && desc.endsWith('Demonstration record.') && row.contentHtml === html([desc, `<p><em>${notice}</em></p>`]);
    if (row.type === 'webinar') return row.externalUrl === 'https://meet.example.com/admission-sathi-demo-webinar'
        && desc.endsWith('Demonstration record.') && row.contentHtml === html([desc, `<p><em>${notice}</em></p>`]);
    // These authored process explainers have a seed marker; require multiple original
    // independent fingerprints and no source link, rather than deleting any notice-bearing article.
    if (row.type === 'state_counselling_guide') {
        const state = STATE_SEEDS.slice(0,10).find((s) => row.title === `${s.name} Engineering Counselling Guide ${row.year}`);
        if (!state) return false;
        const authority = state.counsellingAuthority ?? 'the designated state counselling authority';
        return desc === `How engineering counselling works in ${state.name}: registration with ${authority}, document verification, choice filling, seat allotment rounds and reporting. Process explainer only — verify every date and fee on the official portal.`
            && row.contentHtml === html([
                `<h2 id="who-conducts">Who conducts the counselling</h2>`,
                `Admission to state-quota engineering seats in ${state.name} is handled centrally by ${authority}. Institute-level seats left vacant after the central rounds are usually filled by the colleges themselves under the authority's rules.`,
                `<h2 id="registration">Step 1 — Registration</h2>`,
                'Create an account on the counselling portal, enter your entrance exam roll number and personal details, then pay the registration fee. Use a mobile number and email you will keep access to for the whole cycle, because allotment and reporting alerts go there.',
                `<h2 id="verification">Step 2 — Document verification</h2>`,
                'Upload or physically verify your Class 10 and 12 marksheets, entrance exam scorecard, domicile proof, category certificate (if claiming reservation) and income certificate where a fee concession is claimed. Mismatched names or missing certificates are the most common reason a candidature is put on hold.',
                `<h2 id="choice-filling">Step 3 — Choice filling and locking</h2>`,
                'Order college-and-branch combinations strictly by genuine preference — allotment engines honour your order, not your expectations. Fill more choices than you think you need, keep a few safe options at the bottom, and lock before the window closes; unlocked choices may be auto-locked as submitted.',
                `<h2 id="allotment">Step 4 — Seat allotment rounds</h2>`,
                'Seats are allotted over multiple rounds using merit, category, quota and your locked preference order. If you are allotted a seat you can typically freeze it, or opt to float or slide for a better choice in later rounds while retaining the current seat, subject to the rules published for that cycle.',
                `<h2 id="reporting">Step 5 — Reporting and fee payment</h2>`,
                'Pay the seat acceptance fee online within the stated window and report to the allotted institute (or a designated help centre) with original documents. Missing the reporting window normally cancels the allotment and can forfeit the fee.',
                `<h2 id="mop-up">Mop-up and spot rounds</h2>`,
                'Vacant seats after the main rounds go to mop-up or spot counselling, which may be open to fresh registrations. Eligibility, fees and reporting timelines for these rounds are announced separately by the authority.',
                `<p><em>${DEMO_DATA_NOTICE}</em></p>`,
            ]);
    }
    if (row.type === 'admission_calendar') {
        const stream = row.title === `Engineering Admission Calendar ${row.year}` ? 'engineering'
            : row.title === `Medical Admission Calendar ${row.year}` ? 'medical' : null;
        if (!stream) return false;
        const calendar = { stream };
        const expectedDesc = stream === 'engineering'
            ? `Stage-wise engineering admission cycle for ${row.year}: entrance exam registration, exam and result, central and state counselling rounds, then institute reporting. Sequence only — confirm every date with the official authority.`
            : `Stage-wise medical admission cycle for ${row.year}: entrance exam registration, exam and result, all-India and state quota counselling rounds, then college reporting. Sequence only — confirm every date with the official authority.`;
        return desc === expectedDesc && row.contentHtml === html([
                `<h2 id="how-to-use">How to use this calendar</h2>`,
                `This calendar lists the ${calendar.stream} admission cycle in the order the stages actually occur, without asserting any date. Official notifications shift every year, so treat each stage as a checkpoint and confirm the window on the conducting authority's portal.`,
                `<h2 id="stages">Stages in order</h2>`,
                '<ol><li>Entrance exam notification and online registration</li><li>Correction window and admit card release</li><li>Exam date, answer key and objection window</li><li>Result and scorecard download</li><li>Counselling registration and document verification</li><li>Choice filling and locking</li><li>Seat allotment rounds, then freeze, float or slide</li><li>Fee payment and reporting to the allotted institute</li><li>Mop-up or spot rounds for vacant seats</li></ol>',
                `<h2 id="what-to-track">What to track yourself</h2>`,
                'Keep the official portal, your registration number and your document set in one place, and check the authority notice board weekly once the cycle opens. Deadlines are rarely extended twice.',
                `<p><em>${DEMO_DATA_NOTICE}</em></p>`,
            ]);
    }
    return false;
}

async function makePlan(db: Db, includeConfirmedDemoOperations: boolean, session?: ClientSession): Promise<Plan> {
    const changes: Change[] = [];
    const warnings: Record<string, number> = {};
    const warn = (key: string, count = 1) => { warnings[key] = (warnings[key] ?? 0) + count; };
    const rows = (collection: string, filter: Filter<Document>) =>
        db.collection(collection).find(filter, { session }).sort({ _id: 1 }).toArray();
    const remove = (collection: string, before: Row, reason: string) => changes.push({ collection, before, reason, kind: 'delete' });
    const update = (collection: string, before: Row, reason: string, set: Document, unset: string[]) => {
        for (const key of Object.keys(set)) if (same(before[key], set[key])) delete set[key];
        unset = unset.filter((key) => before[key] !== undefined && !Object.hasOwn(set, key));
        if (Object.keys(set).length || unset.length) changes.push({ collection, before, reason, kind: 'update', set, unset });
    };

    const colleges = (await rows('colleges', { slug: { $in: [...colSeeds.keys()] }, dataSourceNote: notice })).filter(isExactDemoCollege);
    const collegeById = new Map(colleges.map((r) => [String(r._id), r]));
    const collegeIds = colleges.map((r) => r._id);
    if (collegeIds.length) {
        for (const row of await rows('collegecourses', { college: { $in: collegeIds } })) {
            const parent = collegeById.get(String(row.college));
            // The offering is a claim about a proven fictitious institute; only
            // remove linked rows sharing its exact denormalised identity.
            if (parent && row.collegeSlug === parent.slug && row.collegeName === parent.name) remove('collegecourses', row, 'offering attached to exact fictitious college');
            else warn('college-course with mismatched identity retained');
        }
        for (const row of colleges) remove('colleges', row, 'exact synthetic college identity + canonical notice');
        // Operational history is never deleted or rewritten. Count references only.
        for (const [name, filter] of [
            ['leads', { collegeInterest: { $in: collegeIds } }],
            ['saveditems', { entityType: 'college', entityId: { $in: collegeIds } }],
            ['comparisons', { colleges: { $in: collegeIds } }],
            ['reviews', { college: { $in: collegeIds }, $or: [{ user: { $ne: null } }, { email: { $ne: null } }] }],
            ['articles', { relatedColleges: { $in: collegeIds } }],
            ['analyticsevents', { entityId: { $in: collegeIds } }],
        ] as [string, Filter<Document>][]) {
            const count = await db.collection(name).countDocuments(filter, { session });
            if (count) warn(`retained historical ${name} references`, count);
        }
    }
    for (const row of await rows('rankings', { publisher: 'NIRF (demonstration data)' })) remove('rankings', row, 'explicit seeded ranking publisher');
    for (const row of await rows('reviews', { $nor: [{ user: { $ne: null } }, { email: { $ne: null } }], $or: demoReviewExclusions(), verificationStatus: 'unverified', ipHash: null })) {
        remove('reviews', row, 'exact anonymous seed template; no actual submitting identity');
    }

    const datasets = (await rows('predictordatasets', { sourceNote: notice, sourceFileName: /-demo\.csv$/ })).filter(isExactDemoDataset);
    const datasetIds = datasets.map((r) => r._id);
    if (datasetIds.length) {
        for (const row of await rows('cutoffs', { dataset: { $in: datasetIds } })) remove('cutoffs', row, 'belongs to explicitly synthetic cutoff dataset');
        for (const row of await rows('predictors', { activeDataset: { $in: datasetIds } })) update('predictors', row, 'remove reference to synthetic dataset', {}, ['activeDataset']);
        for (const row of datasets) remove('predictordatasets', row, 'canonical source note + demo CSV filename');
    }

    for (const row of await rows('resources', { $or: [
        { fileUrl: { $in: ['/resources/sample-paper.pdf', '/resources/sample-ebook.pdf'] } },
        { externalUrl: 'https://meet.example.com/admission-sathi-demo-webinar' },
        { description: /Demonstration record\.$/ }, { type: { $in: ['guide', 'admission_calendar', 'state_counselling_guide'] } },
    ] })) {
        if (isExactDemoResource(row)) remove('resources', row, 'exact generated sample asset and/or seed content');
        else if (typeof row.description === 'string' && row.description.includes('Demonstration record.')) warn('edited/unmatched resource retained');
    }
    for (const row of await rows('newsposts', { $or: NEWS_SEED_FINGERPRINTS })) remove('newsposts', row, 'exact seeded news fingerprint without authored link');
    for (const row of await rows('articles', { slug: { $in: [...articleSeeds.keys()] }, author: null, reviewer: null })) {
        const seed = articleSeeds.get(row.slug);
        if (seed && row.title === seed.title && row.excerpt === seed.excerpt && row.category === seed.category
            && row.authorName === 'Admission Sathi Editorial Team' && row.contentHtml === exactArticleBody(seed)
            && (!Array.isArray(row.revisions) || row.revisions.length === 0)) remove('articles', row, 'complete original seed article body and author');
        else if (typeof row.contentHtml === 'string' && row.contentHtml.includes(notice)) warn('edited/unmatched article retained');
    }

    const exams = (await rows('exams', { slug: { $in: [...examSeeds.keys()] }, officialWebsite: 'https://example.org' })).filter(isExactDemoExam);
    for (const row of exams) {
        const seed = examSeeds.get(row.slug)!;
        const offsets = seed.monthOffsets;
        const unset: string[] = [];
        const official = verifiedExamPortals[row.slug];
        const set: Document = {
            overviewHtml: `<p>${seed.name} (${seed.shortName}). Dates, eligibility and fees must be checked in the authority’s official bulletin for the relevant examination cycle.</p>`,
            // Do not leave a false claim that the site has verified complete
            // 2027 dates while the official cycle is still awaiting review.
            predictorEnabled: false,
        };
        if (official) set.officialWebsite = official;
        else unset.push('officialWebsite');
        if (row.slug === 'gpat' && row.conductingBody === 'National Testing Agency') set.conductingBody = 'National Board of Examinations in Medical Sciences';
        if (row.applicationFee?.note === 'Indicative demonstration fee. Confirm on the official portal.'
            && row.applicationFee.general === seed.feeGeneral && row.applicationFee.reserved === seed.feeReserved) unset.push('applicationFee');
        else if (row.applicationFee?.note === 'Indicative demonstration fee. Confirm on the official portal.') warn('exam fee changed; retained for review');
        const dates: [string, number, number][] = [
            ['registrationStart', offsets.registrationStart, 5], ['registrationEnd', offsets.registrationEnd, 25],
            ['examDateFrom', offsets.exam, 10], ['examDateTo', offsets.exam, 14], ['admitCardDate', offsets.exam, 1],
            ['resultDate', offsets.result, 8], ['counsellingStart', offsets.result + 1, 5],
        ];
        const dateRows = await rows('examdates', { exam: row._id, examShortName: seed.shortName });
        const anchors = [row.createdAt, row.updatedAt, ...dateRows.map((d) => d.createdAt)];
        for (const [key, offset, day] of dates) {
            if (seedDateMatches(row[key], anchors, offset, day)) unset.push(key);
            else if (row[key] != null) warn('exam date differs from seed formula; retained');
        }
        const eventOffsets: Record<string, number> = { registrationStart: offsets.registrationStart, registrationEnd: offsets.registrationEnd, correction: offsets.registrationEnd, admitCard: offsets.exam, exam: offsets.exam, answerKey: offsets.exam, result: offsets.result, counselling: offsets.result + 1 };
        for (const d of dateRows) {
            const index = EXAM_DATE_EVENTS.findIndex((e) => e.event === d.event);
            if (index < 0 || d.description || d.endDate || d.sessionLabel) { warn('authored exam date retained'); continue; }
            const event = EXAM_DATE_EVENTS[index]!;
            const offset = eventOffsets[event.key] ?? 0;
            if (d.examYear === row.examYear && d.displayOrder === (index + 1) * 10 && d.isKeyDate === event.isKeyDate
                && d.isTentative === (offset > 3) && seedDateMatches(d.startDate, [d.createdAt, row.createdAt, row.updatedAt], offset, 9 + index)) {
                remove('examdates', d, 'exact generated date event, order and calendar formula');
            } else warn('non-matching exam date retained');
        }
        // Remove only known generic specimen text. Any authored change survives.
        const expected: Record<string,string> = {
            eligibilityHtml: html(['Candidates must have passed the qualifying examination from a recognised board with the minimum aggregate prescribed in the official information bulletin.', '<ul><li>Age limit as specified by the conducting body</li><li>Subject combination requirements for the target programme</li><li>Number of permitted attempts, where applicable</li></ul>']),
            applicationProcessHtml: html(['<ol><li>Register with a valid email address and mobile number</li><li>Complete the application form and upload documents</li><li>Pay the application fee online</li><li>Download the confirmation page</li></ol>']),
            patternHtml: html(['The paper is delivered in the mode(s) listed above. Section-wise weightage, marking scheme and negative marking are published in the official bulletin each cycle.']),
            syllabusHtml: html(['The syllabus follows the prescribed board curriculum for the qualifying classes. Download the topic-wise breakdown from the resources section.']),
            preparationTipsHtml: html(['Build a weekly plan, attempt full-length mocks under timed conditions and maintain an error log for every mock you review.']),
            admitCardHtml: html(['Admit cards are released a few days before the exam on the official portal.']),
            resultHtml: html(['Results are published with scores, percentile and category-wise qualifying marks.']),
            cutoffHtml: html(['Closing scores vary each year with the number of candidates and seat availability. Use the predictor for an estimate band.']),
            counsellingHtml: html(['Counselling is conducted in multiple rounds with choice filling, seat allotment, document verification and reporting.']),
        };
        for (const [key, expectedValue] of Object.entries(expected)) if (row[key] === expectedValue) unset.push(key);
        if (Array.isArray(row.faqs)) set.faqs = row.faqs.filter((f: Document) => !(
            (f.question === `Who conducts ${seed.shortName}?` && f.answer === `${seed.shortName} is conducted by ${seed.conductingBody}.`) ||
            (f.question === `Is there negative marking in ${seed.shortName}?` && f.answer === 'The marking scheme is published in the official information bulletin for each cycle. Check the exam pattern tab for the current scheme.') ||
            (f.question === `Can Admission Sathi help with ${seed.shortName} counselling?` && f.answer === 'Yes. Book a free counselling session and our counsellors will help you with choice filling and document preparation.')
        ));
        update('exams', row, 'scrub exactly seeded values; preserve real exam identity and authored edits', set, unset);
    }

    for (const row of await rows('courses', { slug: { $in: [...courseSeeds.keys()] } })) {
        const seed = courseSeeds.get(row.slug)!;
        if (row.name !== seed.name) continue;
        const set: Document = {};
        const unset: string[] = [];
        if (row.averageFee?.note === notice && row.averageFee.min === seed.feeMin && row.averageFee.max === seed.feeMax
            && row.averageFee.currency === 'INR') unset.push('averageFee');
        if (row.averageSalary?.note === 'Illustrative demonstration range.' && row.averageSalary.min === seed.salaryMin
            && row.averageSalary.max === seed.salaryMax) unset.push('averageSalary');
        const overview = html([
            `${seed.name} is a ${seed.durationLabel.toLowerCase()} ${seed.level.toLowerCase()} programme in the ${row.categoryName} stream.`,
            `The programme combines core theory, laboratory or practical work and industry exposure. ${notice}`,
        ]);
        if (row.overview === overview) set.overview = `<p>${seed.name}. Programme details, eligibility and costs vary by institution; consult the official programme prospectus.</p>`;
        if (row.careerHtml === html([`Graduates typically work as ${seed.jobRoles.join(', ')}.`, `Commonly reported recruiters include ${seed.recruiters.join(', ')}. Salary ranges depend on institute, location and specialisation.`])) unset.push('careerHtml');
        if (same(row.topRecruiters, seed.recruiters) && row.overview === overview) set.topRecruiters = [];
        if (Array.isArray(row.highlights)) set.highlights = row.highlights.filter((h: Document) => !(h.label === 'Average fee' && h.value === `₹${(seed.feeMin / 100000).toFixed(1)}L – ₹${(seed.feeMax / 100000).toFixed(1)}L`));
        if (Array.isArray(row.faqs)) set.faqs = row.faqs.filter((f: Document) => !(f.question === `What is the average fee for ${seed.name}?` && f.answer === `Demonstration fee range is ₹${seed.feeMin.toLocaleString('en-IN')} to ₹${seed.feeMax.toLocaleString('en-IN')} for the full programme. Verify with the institute.`));
        update('courses', row, 'remove seeded fee/salary and recruiter claims without removing course identity', set, unset);
        for (const spec of await rows('specializations', { course: row._id })) {
            if (seed.specializations.includes(spec.name) && spec.slug === slugify(spec.name)
                && spec.description === `${spec.name} specialisation within ${seed.name}, covering focused coursework, labs and projects in this area.`
                && spec.careerScope === `Graduates of the ${spec.name} specialisation typically work in roles aligned to this domain.`
                && spec.averageSalary?.min === seed.salaryMin && spec.averageSalary?.max === seed.salaryMax) {
                update('specializations', spec, 'remove exact generated salary claim', {}, ['averageSalary']);
            }
        }
    }

    for (const row of await rows('scholarships', { slug: { $in: [...scholarshipSeeds.keys()] }, applicationUrl: 'https://example.org/apply' })) {
        const seed = scholarshipSeeds.get(row.slug)!;
        const details = html([`${seed.name} is offered by ${seed.provider}. The benefit is provided as ${seed.benefitType.toLowerCase()}.`, `<strong>${notice}</strong>`]);
        if (row.name !== seed.name || row.provider !== seed.provider || row.detailsHtml !== details
            || row.description !== `${seed.name} supports eligible students with ${seed.benefitType.toLowerCase()} assistance.`
            || row.benefitType !== seed.benefitType) { warn('edited scholarship retained'); continue; }
        if (row.slug === 'pragati-scholarship-girls' || row.slug === 'saksham-scholarship') {
            // The schemes themselves are real, but every original amount and eligibility value was a fixture.
            const eligibility = html([`<ul>${[
                seed.minPercentage ? `<li>Minimum ${seed.minPercentage}% in the qualifying examination</li>` : '',
                seed.maxFamilyIncome ? `<li>Annual family income up to ₹${seed.maxFamilyIncome.toLocaleString('en-IN')}</li>` : '',
                `<li>Applicable categories: ${seed.targetCategories.join(', ')}</li>`,
                `<li>Applicable levels: ${seed.targetLevels.join(', ')}</li>`,
            ].filter(Boolean).join('')}</ul>`]);
            const unset = ['amountMin', 'amountMax', 'applicationStart', 'applicationDeadline', 'minPercentage', 'maxFamilyIncome'].filter((key) => {
                if (key === 'applicationStart') return seedDateMatches(row[key], [row.createdAt, row.updatedAt], seed.deadlineMonthOffset - 2, 1);
                if (key === 'applicationDeadline') return seedDateMatches(row[key], [row.createdAt, row.updatedAt], seed.deadlineMonthOffset, 28);
                return same(row[key], seed[key as keyof typeof seed]);
            });
            if (row.eligibilityHtml === eligibility) unset.push('eligibilityHtml');
            update('scholarships', row, 'preserve real AICTE scheme; remove exact demo values and use government portal', {
                provider: 'AICTE',
                applicationUrl: 'https://scholarships.gov.in/All-Scholarships',
                detailsHtml: '<p>Check the National Scholarship Portal for current academic-year guidelines, eligibility, benefit amount and dates.</p>',
                description: `${row.name}. Official scheme information is available on the National Scholarship Portal.`,
                // Keep a real scheme visible without asserting the fictional amount/type.
                benefitType: 'Other',
            }, unset);
        } else {
            // These precise provider/name combinations are demo-only; do not rename
            // plausible government scheme names into an unsupported live listing.
            const exactEligibility = html([`<ul>${[
                seed.minPercentage ? `<li>Minimum ${seed.minPercentage}% in the qualifying examination</li>` : '',
                seed.maxFamilyIncome ? `<li>Annual family income up to ₹${seed.maxFamilyIncome.toLocaleString('en-IN')}</li>` : '',
                `<li>Applicable categories: ${seed.targetCategories.join(', ')}</li>`,
                `<li>Applicable levels: ${seed.targetLevels.join(', ')}</li>`,
            ].filter(Boolean).join('')}</ul>`]);
            if (row.eligibilityHtml === exactEligibility && same(row.targetLevels, seed.targetLevels) && same(row.targetCategories, seed.targetCategories)
                && seedDateMatches(row.applicationStart, [row.createdAt, row.updatedAt], seed.deadlineMonthOffset - 2, 1)
                && seedDateMatches(row.applicationDeadline, [row.createdAt, row.updatedAt], seed.deadlineMonthOffset, 28)
                && same(row.amountMin, seed.amountMin) && same(row.amountMax, seed.amountMax)
                && same(row.minPercentage, seed.minPercentage) && same(row.maxFamilyIncome, seed.maxFamilyIncome)
                && !row.amountNote) remove('scholarships', row, 'exact explicitly demo-only scholarship and placeholder application');
            else warn('scholarship with edited financial/eligibility fields retained');
        }
    }

    for (const row of await rows('loanproviders', { slug: { $in: [...loanSeeds.keys()] } })) {
        const seed = loanSeeds.get(row.slug)!;
        const details = html([
            `${seed.name} offers education loans for domestic${seed.coversAbroad ? ' and overseas' : ''} programmes.`,
            `Interest rates range from ${seed.interestRateMin}% to ${seed.interestRateMax}% per annum, with a maximum sanction of ₹${(seed.maxLoanAmount / 100000).toFixed(0)} lakh and repayment tenure up to ${seed.maxTenureYears} years.`,
            `<strong>${notice}</strong>`,
        ]);
        if (row.name !== seed.name || row.detailsHtml !== details || row.applyUrl) continue;
        const matchedFields = ['interestRateMin','interestRateMax','maxLoanAmount','maxLoanAmountWithoutCollateral','collateralRequiredAbove','processingFeePercent','moratoriumMonths','maxTenureYears','processingTimeDays','rating'].filter((key) => same(row[key], seed[key as keyof typeof seed]));
        const set: Document = { detailsHtml: '<p>Rates, eligibility and terms require confirmation from the lender’s official website.</p>', status: 'draft', isFeatured: false };
        if (row.summary === seed.summary) matchedFields.push('summary');
        if (row.processingFeeNote === 'No processing fee on select schemes') matchedFields.push('processingFeeNote');
        if (Array.isArray(row.faqs)) set.faqs = row.faqs.filter((f: Document) => !(
            (f.question === 'Is collateral mandatory?' && f.answer === `Collateral is generally required above ₹${(seed.collateralRequiredAbove / 100000).toFixed(1)} lakh.`) ||
            (f.question === 'How long does sanction take?' && f.answer === `Typical processing time is ${seed.processingTimeDays}.`)
        ));
        const downstream = await db.collection('loancalculations').countDocuments({ provider: row._id }, { session });
        const exactFinancialFields = ['interestRateMin','interestRateMax','maxLoanAmount','maxLoanAmountWithoutCollateral','collateralRequiredAbove','processingFeePercent','moratoriumMonths','maxTenureYears','processingTimeDays','rating'];
        if (!downstream && row.summary === seed.summary && exactFinancialFields.every((field) => matchedFields.includes(field))) {
            remove('loanproviders', row, 'entirely synthetic seed lender with no downstream calculation reference');
        } else {
            update('loanproviders', row, 'remove demonstrably seeded financial claims; protect referenced or edited lender identity', set, matchedFields);
            warn('lender with retained downstream history or altered field');
        }
        for (const product of await rows('loanproducts', { provider: row._id, providerName: seed.name })) {
            const purpose = product.purpose;
            if (!['Domestic Study','Study Abroad'].includes(purpose)) continue;
            if (product.name === `${seed.name} ${purpose} Loan` && product.slug === slugify(`${seed.name} ${purpose}`)
                && product.featuresHtml === '<p>Covers tuition, hostel, examination fees, equipment and travel (where applicable).</p>'
                && product.interestRateMin === seed.interestRateMin + (purpose === 'Study Abroad' ? 0.5 : 0)
                && product.interestRateMax === seed.interestRateMax + (purpose === 'Study Abroad' ? 0.75 : 0)
                && product.maxAmount === (purpose === 'Study Abroad' ? seed.maxLoanAmount : Math.round(seed.maxLoanAmount * 0.7))) remove('loanproducts', product, 'exact generated loan product rates and identity');
            else warn('loan product edited; retained');
        }
    }

    for (const row of await rows('counsellors', { slug: { $in: [...counsellorSeeds.keys()] } })) {
        const seed = counsellorSeeds.get(row.slug)!;
        if (row.name === seed.name && row.email === seed.email && row.designation === seed.designation
            && row.bio === `${seed.name} is a ${seed.designation.toLowerCase()} with ${seed.experienceYears} years of experience helping students with ${seed.specializations.join(', ').toLowerCase()}.`
            && row.rating?.average === seed.rating && row.rating.count === seed.ratingCount) {
            // Staff records can be referenced by real enquiries or bookings.
            // Disable discovery/lead routing; never delete an operational identity.
            update('counsellors', row, 'disable matched synthetic staff profile; protect historical booking references', {
                status: 'inactive', isAcceptingLeads: false, isFeatured: false, availability: [],
                bio: 'Profile pending verification.',
            }, ['rating', 'experienceYears', 'qualifications']);
            warn('demo counsellor identity retained for operational history');
        }
    }

    // Separate opt-in for CRM. Require every exact seed identity field, only
    // the original activity records and zero real downstream evidence.
    const leadNames = ['Aditya Sharma','Sneha Nair','Rohit Kumar','Fatima Ansari','Karthik Reddy','Ishita Bose','Manav Patel','Divya Menon','Yashwant Singh','Pooja Deshmukh','Rehan Qureshi','Ananya Iyer'];
    const statuses = ['new','contacted','qualified','session_scheduled','session_completed','follow_up','converted','closed','lost'];
    const sources = ['homepage_counselling_form','predictor_submission','college_enquiry','loan_enquiry','whatsapp_cta'];
    const candidateLeads = await rows('leads', { reference: /^AS-DEMO-\d{4}$/, email: /@example\.com$/ });
    const candidateBookings = await rows('counsellingbookings', { reference: /^BK-DEMO-\d{4}$/, source: 'seed', meetingLink: 'https://meet.example.org/demo-session' });
    if (!includeConfirmedDemoOperations) {
        if (candidateLeads.length) warn('demo-looking CRM leads retained; opt-in required', candidateLeads.length);
        if (candidateBookings.length) warn('demo-looking bookings retained; opt-in required', candidateBookings.length);
    } else {
        const matchedBookingIds = new Set<string>();
        for (const lead of candidateLeads) {
            const index = Number(String(lead.reference).slice(-4)) - 1;
            const name = leadNames[index];
            const status = statuses[index % statuses.length];
            const exactPhone = `98${String(10000000 + index * 111111).slice(0, 8)}`;
            const exactReference = `AS-DEMO-${String(index + 1).padStart(4,'0')}`;
            const unsafeKeys = ['lastContactedAt','convertedAt','lostReason','duplicateOf','predictionSession','idempotencyKey','userAgent','message','utm','sourceDetail','campaign','state','city','courseInterest','collegeInterest','examInterest','user'];
            if (!name || !status || lead.reference !== exactReference || lead.name !== name || lead.phone !== exactPhone
                || lead.phoneNormalized !== exactPhone.slice(-10) || lead.email !== `${slugify(name)}@example.com`
                || lead.status !== status || lead.source !== sources[index % sources.length]
                || lead.courseInterestName !== ['B.Tech','MBBS','MBA','BCA','B.Sc Nursing'][index % 5]
                || lead.preferredTimeLabel !== ['morning','evening','anytime'][index % 3]
                || lead.priority !== ['low','medium','high'][index % 3]
                || lead.score !== 40 + ((index * 7) % 55) || (lead.contactAttempts ?? 0) !== 0
                || lead.isDuplicate || unsafeKeys.some((key) => lead[key] != null)
                || lead.consent?.ipHash || lead.consent?.given !== true || lead.consent?.textVersion !== 'v1') {
                warn('CRM lead with altered or real operational fields retained'); continue;
            }
            const activities = await rows('leadactivities', { lead: lead._id });
            const created = activities.filter((a) => a.type === 'created'
                && a.title === 'Demonstration lead created by the seed script' && a.isInternal === true
                && a.actorName === 'Seed script' && !a.actor && !a.detail && !a.fromValue && !a.toValue && !a.callOutcome);
            const statusChange = activities.filter((a) => a.type === 'status_change'
                && a.title === `Status moved to ${status.replace(/_/g,' ')}`
                && a.fromValue === 'new' && a.toValue === status && a.isInternal === true
                && (a.actorName === lead.assignedToName || a.actorName === 'Seed script') && !a.actor && !a.detail && !a.callOutcome);
            if (created.length !== 1 || statusChange.length !== (status === 'new' ? 0 : 1)
                || activities.length !== created.length + statusChange.length) {
                warn('CRM lead with real or uncertain activity retained'); continue;
            }
            const bookings = await rows('counsellingbookings', { lead: lead._id });
            const shouldHaveBooking = ['session_scheduled','session_completed','converted'].includes(status);
            if (bookings.length !== (shouldHaveBooking ? 1 : 0) || !same((lead.bookings ?? []).map(String).sort(), bookings.map((b) => String(b._id)).sort())) {
                warn('CRM lead with unexpected booking linkage retained'); continue;
            }
            if (bookings.some((b) => b.reference !== `BK-DEMO-${String(index + 1).padStart(4,'0')}`
                || b.studentName !== name || b.phone !== exactPhone || b.email !== lead.email
                || b.source !== 'seed' || b.meetingLink !== 'https://meet.example.org/demo-session'
                || b.type !== 'career' || b.mode !== 'Video Call' || b.durationMinutes !== 30
                || b.preferredTimeLabel !== 'morning' || b.status !== (status === 'session_scheduled' ? 'confirmed' : 'completed')
                || b.user || b.isPaid || (b.fee ?? 0) !== 0 || b.paymentStatus !== 'not_required'
                || b.idempotencyKey || b.rescheduledFrom || (b.rescheduleCount ?? 0) !== 0 || b.cancellationReason
                || b.internalNotes || b.studentSummary || b.followUpAt || b.feedback?.rating || b.feedback?.comment
                || (b.remindersSent ?? []).length)) {
                warn('CRM lead with edited, paid, user-linked or contacted booking retained'); continue;
            }
            // A seed identity may be later attached to a genuine external workflow.
            // Never read message bodies; test reference existence only.
            const refIds = [lead._id, ...bookings.map((b) => b._id)];
            const refStrings = refIds.map(String);
            let linked = false;
            for (const [name, filter] of [
                ['contactsubmissions', { lead: lead._id }],
                ['predictionsessions', { lead: lead._id }],
                ['leads', { duplicateOf: lead._id }],
                ['auditlogs', { entityId: { $in: refStrings } }],
                ['notifications', { $or: [{ 'payload.leadId': { $in: [...refIds, ...refStrings] } }, { 'payload.bookingId': { $in: [...refIds, ...refStrings] } }, { 'payload.lead': { $in: [...refIds, ...refStrings] } }, { 'payload.booking': { $in: [...refIds, ...refStrings] } }] }],
            ] as [string, Filter<Document>][]) {
                if (await db.collection(name).countDocuments(filter, { session })) { linked = true; break; }
            }
            if (linked) { warn('CRM lead has downstream audit/contact/notification references; retained'); continue; }
            for (const activity of activities) remove('leadactivities', activity, 'confirmed original seed-only lead activity');
            for (const booking of bookings) {
                remove('counsellingbookings', booking, 'confirmed seed-only unpaid booking with no real activity');
                matchedBookingIds.add(String(booking._id));
            }
            remove('leads', lead, 'precisely matched development lead with seed-only history and no real downstream activity');
        }
        for (const b of candidateBookings) if (!matchedBookingIds.has(String(b._id))) warn('unmatched or blended booking retained');
    }
    changes.sort((a,b) => a.collection.localeCompare(b.collection) || String(a.before._id).localeCompare(String(b.before._id)));
    return { database: db.databaseName, includeConfirmedDemoOperations, changes, warnings };
}

export function planHash(plan: Plan): string { return hash(ejson(plan)); }
function summary(plan: Plan) {
    const counts: Record<string, { delete: number; update: number }> = {};
    for (const change of plan.changes) {
        const count = counts[change.collection] ??= { delete: 0, update: 0 };
        count[change.kind] += 1;
    }
    return { database: plan.database, includeConfirmedDemoOperations: plan.includeConfirmedDemoOperations, sha256: planHash(plan), counts, warnings: plan.warnings, plannedDocuments: plan.changes.length };
}
function writeVerifiedBackup(plan: Plan, path: string) {
    if (!isAbsolute(path)) throw new Error('Backup path must be absolute and outside the repository.');
    const relativePath = relative(resolve(process.cwd()), resolve(path));
    if (relativePath === '' || (!relativePath.startsWith('..') && !isAbsolute(relativePath))) throw new Error('Backup must be stored outside the working repository.');
    const data = ejson(plan);
    const fd = openSync(path, 'wx', 0o600); // never overwrite an earlier backup
    try { writeFileSync(fd, data, 'utf8'); fsyncSync(fd); } finally { closeSync(fd); }
    const contents = readFileSync(path, 'utf8');
    if (hash(contents) !== hash(data)) throw new Error('Backup readback SHA mismatch.');
    const parsed = BSON.EJSON.parse(contents, { relaxed: false }) as Plan;
    if (!Array.isArray(parsed.changes) || parsed.changes.length !== plan.changes.length
        || parsed.database !== plan.database) throw new Error('Backup EJSON validation failed.');
    // Parse and serialize the original BSON types, confirming each identity survives.
    for (let i = 0; i < plan.changes.length; i++) {
        if (!same(parsed.changes[i]?.before._id, plan.changes[i]?.before._id)) throw new Error('Backup document ID mismatch.');
    }
    console.log('Verified mutation backup (BSON EJSON, SHA-256):', hash(contents));
}

async function applyPlan(db: Db, plan: Plan, session: ClientSession) {
    const groups = new Map<string, Change[]>();
    for (const change of plan.changes) {
        const list = groups.get(change.collection) ?? [];
        list.push(change);
        groups.set(change.collection, list);
    }
    // Parent documents are sorted last, after dependent rows; entire transaction
    // commits together. No fallback to partial/disconnected destructive writes.
    const order = [...groups.keys()].sort((a,b) => Number(['colleges','predictordatasets','leads'].includes(a)) - Number(['colleges','predictordatasets','leads'].includes(b)) || a.localeCompare(b));
    for (const collection of order) {
        const list = groups.get(collection)!;
        for (let i = 0; i < list.length; i += 250) {
            const chunk = list.slice(i, i + 250);
            const writes: AnyBulkWriteOperation<Document>[] = chunk.map((c) => {
                const filter = { _id: c.before._id };
                if (c.kind === 'delete') return { deleteOne: { filter } };
                const values: Document = { $set: { ...c.set, updatedAt: new Date() } };
                if (c.unset.length) values.$unset = Object.fromEntries(c.unset.map((key) => [key, '']));
                return { updateOne: { filter, update: values } };
            });
            const result = await db.collection(collection).bulkWrite(writes, { ordered: true, session });
            if (result.deletedCount !== chunk.filter((c) => c.kind === 'delete').length
                || result.matchedCount !== chunk.filter((c) => c.kind === 'update').length) throw new Error(`Mutation count mismatch in ${collection}; transaction aborted.`);
        }
    }
}

async function main() {
    const args = process.argv.slice(2);
    const option = (key: string) => { const i = args.indexOf(key); return i < 0 ? undefined : args[i+1]; };
    const database = option('--database');
    const apply = args.includes('--apply');
    const includeConfirmedDemoOperations = args.includes('--include-confirmed-demo-operations');
    const expectedSha = option('--expect-plan-sha');
    const backup = option('--backup');
    if (!database || !/^[\w-]+$/.test(database)) throw new Error('Explicit --database <database-name> is required.');
    if (apply && (!expectedSha || !/^[a-f0-9]{64}$/.test(expectedSha) || !backup)) {
        throw new Error('--apply requires --expect-plan-sha from a separately reviewed dry run and --backup /absolute/private/new-file.ejson.');
    }
    await import('@/db/load-script-env');
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error('MONGODB_URI is required; load securely from environment.');
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000, maxPoolSize: 2 });
    try {
        await client.connect();
        const db = client.db(database);
        const plan = await makePlan(db, includeConfirmedDemoOperations);
        console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', ...summary(plan) }, null, 2));
        if (!apply) return;
        if (planHash(plan) !== expectedSha) throw new Error('Plan changed since dry run. Review a fresh plan and SHA; no writes performed.');
        if (!plan.changes.length) return;
        writeVerifiedBackup(plan, backup!);
        // A full transaction re-plans against its snapshot and refuses any drift.
        // withTransaction handles transient transaction retries; every attempt
        // recomputes the original plan hash before changing anything.
        await client.withSession(async (session) => session.withTransaction(async () => {
            const live = await makePlan(db, includeConfirmedDemoOperations, session);
            if (planHash(live) !== expectedSha) throw new Error('Database changed after backup. No cleanup applied.');
            await applyPlan(db, live, session);
        }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, readPreference: 'primary' }));
        const remaining = await makePlan(db, includeConfirmedDemoOperations);
        console.log(JSON.stringify({ committed: true, after: summary(remaining) }, null, 2));
    } finally { await client.close(); }
}

// Importable for pure fingerprint unit tests without opening a connection.
if (process.argv[1]?.endsWith('cleanup-demo-catalog.ts')) {
    main().catch((error: unknown) => {
        // Avoid printing a connection URI or any database record.
        console.error('Cleanup stopped:', error instanceof Error ? error.message.replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi, '[redacted URI]') : 'unexpected failure');
        process.exitCode = 1;
    });
}
