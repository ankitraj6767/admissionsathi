import 'server-only';
import { Types } from 'mongoose';
import { EVIDENCE_REQUEST_TOPICS, MAX_EVIDENCE_REQUESTS } from '@/lib/evidence-requests';
import { APPLICATION_PROGRESS_STATUSES, MAX_TRACKED_PROGRAMMES } from '@/lib/application-progress';
import { ROLES } from '@/config/permissions';
import { PROBABILITY_BANDS } from '@/config/constants';
import { recordedDatasetYear, recordedMetricKind } from '@/lib/prediction-history';
import type { ExportRecord } from '@/db/repositories/account-export.repository';
import {
    ACCOUNT_EXPORT_LIMITS, ACCOUNT_EXPORT_MAX_BYTES, ACCOUNT_EXPORT_PREDICTION_ROWS,
    ACCOUNT_EXPORT_PROFILE_REFS, ACCOUNT_EXPORT_SECTION_BYTES, type AccountExportSection,
} from '@/lib/account-export-limits';

type Row = Record<string, unknown>;
function record(value: unknown): Row {
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Row : {};
}

/** User-authored text is included for a private download, but recognizable
 * credential URLs and bearer tokens are masked. This is not a general PII
 * detector; the UI cautions that own notes/messages can be sensitive. */
function text(value: unknown, max: number): string | undefined {
    if (typeof value !== 'string') return undefined;
    return value
        .replace(/((?:[?#&]|%23|%3f|%26)(?:token|guestproof|access[_-]?token|refresh[_-]?token|session[_-]?token|password|secret|api[_-]?key|authorization|code)(?:=|%3d))[^\s&#]+/gi, '$1[redacted]')
        .replace(/\bBearer\s+[A-Za-z0-9._~+\/=-]{8,}/gi, 'Bearer [redacted]')
        .replace(/(?:\b[cr]1_[A-Za-z0-9_-]{43}(?![A-Za-z0-9_-])|\bsha256_[a-f0-9]{64}(?![a-f0-9]))/g, '[redacted]')
        .slice(0, max);
}
const number = (value: unknown): number | undefined => typeof value === 'number' && Number.isFinite(value) ? value : undefined;
const bool = (value: unknown): boolean | undefined => typeof value === 'boolean' ? value : undefined;
const date = (value: unknown): string | undefined => {
    if (!(value instanceof Date) && typeof value !== 'string') return undefined;
    if (typeof value === 'string' && !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)) return undefined;
    const parsed = value instanceof Date ? value : new Date(value);
    if (!Number.isFinite(parsed.getTime())) return undefined;
    if (typeof value === 'string' && value.length === 10 && parsed.toISOString().slice(0, 10) !== value) return undefined;
    return parsed.toISOString();
};
const catalogueSlug = (value: unknown) => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,159}$/.test(value) ? value : undefined;
const catalogueId = (value: unknown): string | undefined => {
    const id = value instanceof Types.ObjectId ? value.toHexString() : typeof value === 'string' ? value : '';
    return /^[a-f0-9]{24}$/i.test(id) ? id : undefined;
};

function textList(value: unknown, limit: number, max: number): string[] | undefined {
    return Array.isArray(value) ? value.slice(0, limit).flatMap(entry => {
        const clean = text(entry, max);
        return clean === undefined ? [] : [clean];
    }) : undefined;
}
function referenceList(value: unknown) {
    return Array.isArray(value) ? value.slice(0, ACCOUNT_EXPORT_PROFILE_REFS).flatMap(entry => {
        const ref = catalogueId(entry);
        return ref ? [ref] : [];
    }) : undefined;
}
function allowedEnum(value: unknown, values: readonly string[]) {
    return typeof value === 'string' && values.includes(value) ? value : undefined;
}
function allowedList(value: unknown, values: readonly string[]) {
    return Array.isArray(value) ? value.slice(0, values.length).filter((entry): entry is string => typeof entry === 'string' && values.includes(entry)) : undefined;
}

function accountSection(raw: Row) {
    const profile = record(raw.profile), preferences = record(raw.notificationPreferences), consent = record(raw.consent);
    return {
        name: text(raw.name, 120), email: text(raw.email, 254), phone: text(raw.phone, 30),
        emailVerifiedAt: date(raw.emailVerified), phoneVerifiedAt: date(raw.phoneVerified),
        status: allowedEnum(raw.status, ['active', 'pending', 'suspended']),
        roles: allowedList(raw.roles, ROLES),
        profile: {
            stateCatalogueReference: catalogueId(profile.state), cityCatalogueReference: catalogueId(profile.city),
            currentQualification: text(profile.currentQualification, 120), passingYear: number(profile.passingYear),
            gender: text(profile.gender, 40), category: text(profile.category, 40), dateOfBirth: date(profile.dateOfBirth),
            interestedCourseCatalogueReferences: referenceList(profile.interestedCourses),
            interestedExamCatalogueReferences: referenceList(profile.interestedExams),
        },
        notificationPreferences: {
            channels: allowedList(preferences.channels, ['email', 'whatsapp', 'sms', 'in_app']),
            examAlerts: bool(preferences.examAlerts), admissionAlerts: bool(preferences.admissionAlerts),
            savedCollegeUpdates: bool(preferences.savedCollegeUpdates), marketing: bool(preferences.marketing),
        },
        consent: {
            termsAcceptedAt: date(consent.termsAcceptedAt), marketingOptIn: bool(consent.marketingOptIn),
            dataProcessing: bool(consent.dataProcessing),
        },
        createdAt: date(raw.createdAt), updatedAt: date(raw.updatedAt), lastLoginAt: date(raw.lastLoginAt),
    };
}
const dates = (row: Row) => ({ createdAt: date(row.createdAt), updatedAt: date(row.updatedAt) });
function saved(row: Row) {
    const progress = record(row.applicationProgress);
    const applicationProgress = row.entityType === 'college' && Array.isArray(progress.entries) ? progress.entries.slice(0, MAX_TRACKED_PROGRAMMES).map(value => {
        const entry = record(value);
        return { programmeReference: catalogueId(entry.programmeId), programmeName: text(entry.programmeName, 220), userReportedStatus: allowedEnum(entry.status, APPLICATION_PROGRESS_STATUSES), reportedSubmittedOn: date(entry.submittedOn)?.slice(0, 10), personalFollowUpOn: date(entry.followUpOn)?.slice(0,10) };
    }) : undefined;
    const requests = record(row.evidenceRequests);
    const evidenceRequests = row.entityType === 'college' && Array.isArray(requests.entries) ? requests.entries.slice(0,MAX_EVIDENCE_REQUESTS).flatMap(value => {
        const entry = record(value), scope = allowedEnum(entry.scope, ['college','programme']), topic = allowedEnum(entry.topic, EVIDENCE_REQUEST_TOPICS);
        const programmeReference = scope === 'programme' ? catalogueId(entry.programmeId) : undefined;
        return scope && topic && (scope === 'college' || programmeReference) ? [{ scope, topic, programmeReference, programmeName: scope === 'programme' ? text(entry.programmeName,220) : undefined }] : [];
    }) : undefined;
    return {
        entityType: allowedEnum(row.entityType, ['college','course','exam','article','scholarship','comparison','resource']),
        entityName: text(row.entityName, 240), publicSlug: catalogueSlug(row.entitySlug),
        privateNote: text(row.note, 600), applicationProgress, evidenceRequests, ...dates(row),
    };
}
function enquiry(row: Row) {
    const consent = record(row.consent);
    return {
        reference: text(row.reference, 80), name: text(row.name, 140), phone: text(row.phone, 30), email: text(row.email, 254),
        stateName: text(row.stateName, 120), cityName: text(row.cityName, 120),
        courseInterestName: text(row.courseInterestName, 240), collegeInterestName: text(row.collegeInterestName, 240),
        examInterestName: text(row.examInterestName, 180), submittedMessage: text(row.message, 2000),
        preferredTimeLabel: text(row.preferredTimeLabel, 60), source: text(row.source, 80), status: text(row.status, 80),
        ownerWithdrawnAt: date(row.ownerWithdrawnAt),
        consent: { given: bool(consent.given), givenAt: date(consent.givenAt), textVersion: text(consent.textVersion, 40) },
        ...dates(row),
    };
}
function booking(row: Row) {
    const feedback = record(row.feedback);
    return {
        reference: text(row.reference, 80), type: text(row.type, 80), mode: text(row.mode, 80),
        studentName: text(row.studentName, 140), phone: text(row.phone, 30), email: text(row.email, 254),
        stateName: text(row.stateName, 120), cityName: text(row.cityName, 120), courseInterest: text(row.courseInterest, 200),
        assignedCounsellorName: text(row.counsellorName, 140),
        scheduledAt: date(row.scheduledAt), durationMinutes: number(row.durationMinutes),
        timezone: text(row.timezone, 80), preferredTimeLabel: text(row.preferredTimeLabel, 60),
        status: text(row.status, 80), isPaid: bool(row.isPaid), fee: number(row.fee), paymentStatus: text(row.paymentStatus, 60),
        rescheduledFrom: date(row.rescheduledFrom), rescheduleCount: number(row.rescheduleCount),
        feedback: { rating: number(feedback.rating), comment: text(feedback.comment, 2000), submittedAt: date(feedback.submittedAt) },
        ...dates(row),
    };
}
function prediction(row: Row) {
    const input = record(row.inputs);
    const stored = Array.isArray(row.results) ? row.results.slice(0, ACCOUNT_EXPORT_PREDICTION_ROWS) : [];
    const results = stored.flatMap(raw => {
        const result = record(raw);
        const collegeName = text(result.collegeName, 240), collegeSlug = catalogueSlug(result.collegeSlug);
        if (!collegeName?.trim() && !collegeSlug) return [];
        return [{
            collegeName, collegeSlug, branchName: text(result.branchName, 240),
            band: allowedEnum(result.band, PROBABILITY_BANDS),
            previousClosing: number(result.previousClosing), expectedClosing: number(result.expectedClosing),
            category: text(result.category, 80), quota: text(result.quota, 80), round: number(result.round),
            location: text(result.location, 240), annualFee: number(result.annualFee), nirfRank: number(result.nirfRank),
        }];
    });
    const storedResultRows = number(row.storedResultRows);
    return {
        predictorSlug: catalogueSlug(row.predictorSlug), datasetVersion: number(row.datasetVersion),
        datasetYear: recordedDatasetYear(row.datasetYear), metricKind: recordedMetricKind(row.metricKind),
        resultCountAtRun: number(row.resultCount), completedAt: date(row.completedAt), createdAt: date(row.createdAt),
        inputs: {
            predictorSlug: catalogueSlug(input.predictorSlug), metricValue: number(input.metricValue),
            category: text(input.category, 80), gender: text(input.gender, 40), homeState: text(input.homeState, 120),
            quota: text(input.quota, 80), round: number(input.round),
            branches: textList(input.branches, 10, 200), preferredStates: textList(input.preferredStates, 10, 120),
            collegeType: text(input.collegeType, 60),
        },
        storedResultRows, includedResultRows: results.length,
        moreStoredResultRows: storedResultRows !== undefined ? storedResultRows > results.length : stored.length > results.length,
        results,
    };
}
function loan(row: Row) {
    return {
        courseFee: number(row.courseFee), loanAmount: number(row.loanAmount), interestRate: number(row.interestRate),
        tenureMonths: number(row.tenureMonths), moratoriumMonths: number(row.moratoriumMonths), processingFeePercent: number(row.processingFeePercent),
        emi: number(row.emi), totalInterest: number(row.totalInterest), totalRepayment: number(row.totalRepayment), ...dates(row),
    };
}
function review(row: Row) {
    const ratings = record(row.ratings);
    const validRating = (value: unknown) => {
        const score = number(value);
        return score !== undefined && score >= 1 && score <= 5 ? score : undefined;
    };
    return {
        collegeName: text(row.collegeName, 240), collegeSlug: catalogueSlug(row.collegeSlug),
        recordedAuthorLabel: text(row.authorName, 120), isAnonymous: bool(row.isAnonymous),
        courseName: text(row.courseName, 240), passingYear: number(row.passingYear),
        title: text(row.title, 200), reviewText: text(row.reviewText, 6000), pros: text(row.pros, 1500), cons: text(row.cons, 1500),
        ratings: { overall: validRating(ratings.overall), placement: validRating(ratings.placement), faculty: validRating(ratings.faculty),
            infrastructure: validRating(ratings.infrastructure), campusLife: validRating(ratings.campusLife), valueForMoney: validRating(ratings.valueForMoney) },
        moderationStatus: allowedEnum(row.moderationStatus, ['pending','approved','rejected','hidden']), ...dates(row),
    };
}
function comparison(row: Row) {
    return {
        title: text(row.title, 200),
        recordedShareExpiryAt: date(row.shareExpiresAt),
        recordedShareRevokedAt: date(row.shareRevokedAt),
        publicCollegeSlugs: Array.isArray(row.collegeSlugs) ? row.collegeSlugs.slice(0, 4).flatMap(value => {
            const slug = catalogueSlug(value);
            return slug ? [slug] : [];
        }) : undefined,
        ...dates(row),
    };
}
function inAppNotice(row: Row) {
    return {
        event: typeof row.event === 'string' && /^[a-z][a-z0-9_.-]{1,80}$/.test(row.event) ? row.event : undefined,
        createdAt: date(row.createdAt), sentAt: date(row.sentAt), readAt: date(row.readAt),
    };
}

const PROJECTORS: Record<AccountExportSection, (row: Row) => Row> = {
    savedItems: saved, enquiries: enquiry, counsellingBookings: booking, predictionRuns: prediction,
    loanCalculations: loan, reviews: review, comparisons: comparison, inAppNotificationHistory: inAppNotice,
};

export const ACCOUNT_EXPORT_OMISSIONS = [
    'Latest directly account-linked records only, subject to per-section record and byte limits. A moreRecords flag means this section is not complete.',
    'Missing, malformed and unsupported fields are omitted rather than guessed; long legacy text is bounded, and recognizable credential URL/token strings are redacted. Your submitted free text and notes may contain personal information.',
    'Prediction results are historic stored estimates (not admission offers); loan rows are saved scenarios (not lender approvals). At most 25 stored prediction result rows per run; account profile catalogue reference arrays are bounded to 50 each.',
    'Internal database record IDs, authentication/account-link/session/verification proofs, access or meeting links, staff-only CRM material, staff-authored summaries/reasons, moderation notes, delivery payloads, notification message text and audit/analytics/security logs are excluded. Public catalogue references and relevant booking/enquiry reference numbers remain.',
    'Guest or anonymous records are not claimed through matching email, phone or browser identifiers. Browser-local planner and decision notes, mailbox-based newsletter subscriptions, and assistant transcripts with historical session ownership uncertainty are not included. Contact support if you need an additional record review.',
    'This is a bounded self-service account snapshot, not a comprehensive data-access certification. It does not change, delete, cancel or share any account records.',
];

export interface AccountExportSectionLimit {
    included: number;
    recordLimit: number;
    moreRecords: boolean;
    sizeLimited: boolean;
}
export interface AccountExportResult {
    json: string;
    partial: boolean;
    sections: Record<AccountExportSection, AccountExportSectionLimit>;
}

function boundedSection(section: AccountExportSection, sourceRows: ExportRecord[]) {
    const recordLimit = ACCOUNT_EXPORT_LIMITS[section];
    const rows: Row[] = [];
    let bytes = 2, sizeLimited = false;
    for (const raw of sourceRows.slice(0, recordLimit)) {
        const projected = PROJECTORS[section](record(raw));
        const rowBytes = Buffer.byteLength(JSON.stringify(projected), 'utf8') + 1;
        if (bytes + rowBytes > ACCOUNT_EXPORT_SECTION_BYTES[section]) { sizeLimited = true; break; }
        rows.push(projected);
        bytes += rowBytes;
    }
    const limit: AccountExportSectionLimit = {
        included: rows.length, recordLimit, moreRecords: sourceRows.length > rows.length, sizeLimited,
    };
    return { rows, limit };
}

/** Explicit projected format; no object spread of database records. */
export function formatOwnerAccountExport(raw: { account: Row; sections: Record<AccountExportSection, ExportRecord[]> }, now = new Date()): AccountExportResult {
    const limits = {} as Record<AccountExportSection, AccountExportSectionLimit>;
    const rows = {} as Record<AccountExportSection, Row[]>;
    for (const section of Object.keys(ACCOUNT_EXPORT_LIMITS) as AccountExportSection[]) {
        const result = boundedSection(section, raw.sections[section]);
        limits[section] = result.limit;
        rows[section] = result.rows;
    }
    const profile = record(raw.account.profile);
    const profileRefLimit = {
        limit: ACCOUNT_EXPORT_PROFILE_REFS,
        moreInterestedCourseReferences: Array.isArray(profile.interestedCourses) && profile.interestedCourses.length > ACCOUNT_EXPORT_PROFILE_REFS,
        moreInterestedExamReferences: Array.isArray(profile.interestedExams) && profile.interestedExams.length > ACCOUNT_EXPORT_PROFILE_REFS,
    };
    const partial = Object.values(limits).some(limit => limit.moreRecords) ||
        rows.predictionRuns.some(run => run.moreStoredResultRows === true) ||
        profileRefLimit.moreInterestedCourseReferences || profileRefLimit.moreInterestedExamReferences;
    const json = JSON.stringify({
        schemaVersion: 2, exportedAt: now.toISOString(), account: accountSection(raw.account),
        ...rows,
        exportCoverage: { ownerLinkedOnly: true, partial, sectionLimits: limits, predictionResultsPerRun: ACCOUNT_EXPORT_PREDICTION_ROWS, profileReferenceLimit: profileRefLimit },
        omissionsAndLimits: ACCOUNT_EXPORT_OMISSIONS,
    });
    if (Buffer.byteLength(json, 'utf8') > ACCOUNT_EXPORT_MAX_BYTES) throw new Error('Bounded account export exceeded safe delivery size.');
    return { json, partial, sections: limits };
}
