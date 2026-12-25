import 'server-only';
import examManifest from '../../data/verified/exams-2027-official.json';
import examSupplement from '../../data/verified/exam-calendar-supplement-2027.json';
import scholarshipManifest from '../../data/verified/scholarships-2026-27-official.json';
import { examDateSource } from '@/lib/exam-calendar-display';
import {
    admissionEventBounds, parseAdmissionDate,
    type AdmissionCalendarData, type AdmissionCalendarEvent, type AdmissionCalendarCycle, type AdmissionCategory,
} from '@/lib/admission-calendar';

/** Names/categories only; dates come exclusively from the validated manifests. */
const IDENTITIES: Record<string, { name: string; category: AdmissionCategory }> = {
    'jee-main': { name: 'JEE Main', category: 'Engineering' },
    'jee-advanced': { name: 'JEE Advanced', category: 'Engineering' },
    'neet-ug': { name: 'NEET UG', category: 'Medical' },
    'neet-pg': { name: 'NEET PG', category: 'Medical' },
    'cuet-ug': { name: 'CUET UG', category: 'University Entrance' },
    'cuet-pg': { name: 'CUET PG', category: 'University Entrance' },
    cat: { name: 'CAT', category: 'Management' },
    clat: { name: 'CLAT', category: 'Law' },
    bitsat: { name: 'BITSAT', category: 'Engineering' },
    gate: { name: 'GATE', category: 'Engineering' },
    xat: { name: 'XAT', category: 'Management' },
    mat: { name: 'MAT', category: 'Management' },
    ailet: { name: 'AILET', category: 'Law' },
    nimcet: { name: 'NIMCET', category: 'Computer Applications' },
    gpat: { name: 'GPAT', category: 'Pharmacy' },
    'ini-cet': { name: 'INI CET', category: 'Medical' },
};

const NSP_CALENDAR = 'https://scholarships.gov.in/All-Scholarships';
const NSP_STUDENTS = 'https://scholarships.gov.in/Students';

function reviewedDay(value: string): boolean {
    return parseAdmissionDate(value)?.precision === 'date';
}

function examIssuerUrl(name: string, url: string, reviewed: string): string | null {
    // Reuse the existing public exam source-host allowlist (including the
    // restricted CLAT S3 path), not a new generic HTTPS trust rule.
    return examDateSource({
        examShortName: name, examYear: 2027, event: 'Reviewed source',
        description: `Issuer: ${url}; reviewed ${reviewed}.`,
    })?.url ?? null;
}

function validCycleBounds(event: AdmissionCalendarEvent, firstDay: string, lastDay: string): boolean {
    const start = parseAdmissionDate(event.start);
    const end = parseAdmissionDate(event.end ?? event.start);
    return Boolean(start && end && start.day >= firstDay && end.day <= lastDay && admissionEventBounds(event));
}

/**
 * A reviewed static snapshot is deliberately preferred here over unspecified
 * live catalogue dates or historical demo rows. No production DB access or
 * guesswork. Extend the underlying validated manifests as issuers publish updates.
 */
export function loadAdmissionCalendarData(): AdmissionCalendarData {
    const events: AdmissionCalendarEvent[] = [];
    const examCycles: AdmissionCalendarCycle[] = [];
    const examReviewDate = examManifest.verifiedOn;
    const scholarshipReviewDate = scholarshipManifest.retrievedOn;
    const seen = new Set<string>();

    if (examManifest.cycle === 2027 && reviewedDay(examReviewDate)) {
        const reviewedExams = examSupplement.cycle === 2027 && examSupplement.verifiedOn === examReviewDate
            ? [...examManifest.exams, ...examSupplement.exams] : examManifest.exams;
        for (const exam of reviewedExams) {
            const identity = IDENTITIES[exam.slug];
            if (!identity) continue;
            const portalUrl = examIssuerUrl(identity.name, exam.officialWebsite, examReviewDate);
            const generalSource = examIssuerUrl(identity.name, exam.identitySource, examReviewDate);
            if (!portalUrl || !generalSource) continue;
            let datedCount = 0;
            for (const row of exam.events) {
                const id = `exam-${exam.slug}-${row.key}`;
                if (!/^[a-z0-9-]{1,180}$/.test(id) || seen.has(id) || !row.event.trim() || typeof row.tentative !== 'boolean') continue;
                const sourceUrl = examIssuerUrl(identity.name, row.sourceUrl, examReviewDate);
                if (!sourceUrl) continue;
                const event: AdmissionCalendarEvent = {
                    id, kind: 'exam', category: identity.category, subject: identity.name,
                    title: row.event, authority: exam.conductingBody, cycle: '2027 exam / admission cycle',
                    start: row.date, ...(row.endDate ? { end: row.endDate } : {}),
                    isApplicationWindow: /\b(?:application|registration|correction) window\b/i.test(row.event),
                    tentative: row.tentative, sourceUrl, portalUrl, reviewedOn: examReviewDate,
                    ...('note' in row && typeof row.note === 'string' && row.note ? { note: row.note } : {}),
                    ...(exam.slug === 'cuet-pg' ? {} : { detailHref: `/exams/${exam.slug}/dates` }),
                };
                if (!validCycleBounds(event, '2026-01-01', '2027-12-31')) continue;
                seen.add(id);
                datedCount += 1;
                events.push(event);
            }
            examCycles.push({
                subject: identity.name, category: identity.category, portalUrl,
                sourceUrl: generalSource, note: exam.cycleNote, datedCount,
            });
        }
    }

    if (scholarshipManifest.academicYear === '2026-27' && reviewedDay(scholarshipReviewDate)
        && scholarshipManifest.applicationPortal === NSP_STUDENTS) {
        for (const scheme of scholarshipManifest.schemes) {
            const id = `scholarship-${scheme.slug}`;
            if (!/^[a-z0-9-]{1,180}$/.test(id) || seen.has(id) || scheme.calendarSource !== NSP_CALENDAR
                || !scheme.name.trim() || !scheme.provider.trim()) continue;
            // The reviewed NSP manifest has India date-only student windows.
            // Never infer which student is eligible or invent a closing time.
            if (parseAdmissionDate(scheme.opening)?.precision !== 'date'
                || parseAdmissionDate(scheme.deadline)?.precision !== 'date') continue;
            const event: AdmissionCalendarEvent = {
                id, kind: 'scholarship', category: 'Scholarships', subject: scheme.name,
                title: 'Student application window', authority: scheme.provider,
                cycle: 'Scholarship AY 2026–27',
                start: scheme.opening, end: scheme.deadline, isApplicationWindow: true, tentative: false,
                sourceUrl: scheme.calendarSource, portalUrl: NSP_STUDENTS,
                reviewedOn: scholarshipReviewDate,
                note: scheme.deadlineContext ?? 'NSP student application dates. Check the applicable fresh or renewal schedule and eligibility rules in the official portal.',
                // The directory is available even when a particular manifest
                // scheme has not yet been imported into the database.
                detailHref: '/scholarships',
            };
            if (!validCycleBounds(event, '2026-04-01', '2027-03-31')) continue;
            seen.add(id);
            events.push(event);
        }
    }

    return { examReviewDate, scholarshipReviewDate, events, examCycles };
}
