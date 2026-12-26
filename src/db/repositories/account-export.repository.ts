import 'server-only';
import { Types, type FilterQuery, type Model } from 'mongoose';
import { connectToDatabase } from '@/db/connect';
import { User } from '@/db/models/user.model';
import { SavedItem, Comparison, LoanCalculation, Notification } from '@/db/models/system.model';
import { Lead } from '@/db/models/lead.model';
import { CounsellingBooking } from '@/db/models/counselling.model';
import { PredictionSession } from '@/db/models/predictor.model';
import { Review } from '@/db/models/content.model';
import { ACCOUNT_EXPORT_LIMITS, ACCOUNT_EXPORT_PREDICTION_ROWS, ACCOUNT_EXPORT_PROFILE_REFS } from '@/lib/account-export-limits';
import { notSelfClosedAccountFilter } from '@/lib/auth/closed-account-query';
import { credentialVersion } from '@/lib/auth/credential-version';

export type ExportRecord = Record<string, unknown>;

async function boundedRows<T>(model: Model<T>, filter: FilterQuery<T>, projection: string, limit: number): Promise<ExportRecord[]> {
    // Owner-only strict reads; a DB failure cannot become an apparently empty
    // export. Fetch one extra row to disclose truncation deterministically.
    return model.find(filter, projection + ' -_id').sort({ createdAt: -1, _id: -1 })
        .limit(limit + 1).maxTimeMS(8_000).lean<ExportRecord[]>().exec();
}

// Prediction inputs/results are stored as Mixed, so project an explicit
// bounded typed allowlist within MongoDB before transferring any result rows.
const text = (field: string, max: number) => ({
    $cond: [{ $eq: [{ $type: field }, 'string'] }, { $substrCP: [field, 0, max] }, null],
});
const numeric = (field: string) => ({
    $cond: [{ $in: [{ $type: field }, ['int', 'long', 'double', 'decimal']] }, field, null],
});
const arrayOrEmpty = (field: string) => ({ $cond: [{ $isArray: field }, field, []] });
const textList = (field: string, limit: number, max: number) => ({
    $map: { input: { $slice: [arrayOrEmpty(field), limit] }, as: 'entry', in: text('$$entry', max) },
});
const predictionInput = {
    predictorSlug: text('$inputs.predictorSlug', 140),
    metricValue: numeric('$inputs.metricValue'),
    category: text('$inputs.category', 80),
    gender: text('$inputs.gender', 40),
    homeState: text('$inputs.homeState', 120),
    quota: text('$inputs.quota', 80),
    round: numeric('$inputs.round'),
    branches: textList('$inputs.branches', 10, 200),
    preferredStates: textList('$inputs.preferredStates', 10, 120),
    collegeType: text('$inputs.collegeType', 60),
};
async function boundedPredictions(owner: Types.ObjectId): Promise<ExportRecord[]> {
    return PredictionSession.aggregate<ExportRecord>([
        { $match: { user: owner } },
        { $sort: { createdAt: -1, _id: -1 } },
        { $limit: ACCOUNT_EXPORT_LIMITS.predictionRuns + 1 },
        { $project: {
            _id: 0, predictorSlug: 1, datasetVersion: 1, datasetYear: numeric('$datasetYear'), metricKind: text('$metricKind', 20), resultCount: 1, createdAt: 1, completedAt: 1,
            inputs: predictionInput,
            storedResultRows: { $size: arrayOrEmpty('$results') },
            results: {
                $map: {
                    input: { $slice: [arrayOrEmpty('$results'), ACCOUNT_EXPORT_PREDICTION_ROWS] }, as: 'result',
                    in: {
                        collegeName: text('$$result.collegeName', 240),
                        collegeSlug: text('$$result.collegeSlug', 160),
                        branchName: text('$$result.branchName', 240),
                        band: text('$$result.band', 40),
                        previousClosing: numeric('$$result.previousClosing'),
                        expectedClosing: numeric('$$result.expectedClosing'),
                        category: text('$$result.category', 80),
                        quota: text('$$result.quota', 80),
                        round: numeric('$$result.round'),
                        location: text('$$result.location', 240),
                        annualFee: numeric('$$result.annualFee'),
                        nirfRank: numeric('$$result.nirfRank'),
                    },
                },
            },
        } },
    ]).option({ maxTimeMS: 8_000 }).exec();
}

/** Reads strictly by account ownership, never by supplied contact details,
 * legacy anonymous/session IDs, guest claims or an unrelated account email. */
export async function readOwnerAccountExport(userId: string) {
    if (!/^[0-9a-f]{24}$/i.test(userId)) throw new Error('Account unavailable for export.');
    await connectToDatabase();
    const owner = new Types.ObjectId(userId);
    const account = await User.findOne({ _id: owner, status: 'active', isDeleted: { $ne: true }, ...notSelfClosedAccountFilter() }, {
        name: 1, email: 1, phone: 1, emailVerified: 1, phoneVerified: 1, status: 1, roles: 1,
        'profile.city': 1, 'profile.state': 1, 'profile.currentQualification': 1, 'profile.passingYear': 1,
        'profile.gender': 1, 'profile.dateOfBirth': 1, 'profile.category': 1,
        'profile.interestedCourses': { $slice: ACCOUNT_EXPORT_PROFILE_REFS + 1 },
        'profile.interestedExams': { $slice: ACCOUNT_EXPORT_PROFILE_REFS + 1 },
        'notificationPreferences.channels': 1, 'notificationPreferences.examAlerts': 1,
        'notificationPreferences.admissionAlerts': 1, 'notificationPreferences.savedCollegeUpdates': 1,
        'notificationPreferences.marketing': 1, 'consent.marketingOptIn': 1, 'consent.dataProcessing': 1,
        'consent.termsAcceptedAt': 1, lastLoginAt: 1, createdAt: 1, updatedAt: 1,
        credentialVersion: 1,
    }).maxTimeMS(8_000).lean<ExportRecord>().exec();
    const version = credentialVersion(account?.credentialVersion);
    if (!account || typeof account.email !== 'string' || version === null) throw new Error('Account unavailable for export.');

    const [savedItems, enquiries, counsellingBookings, predictionRuns, loanCalculations, reviews, comparisons, inAppNotificationHistory] = await Promise.all([
        boundedRows(SavedItem, { user: owner }, 'entityType entityName entitySlug note applicationProgress.entries.programmeId applicationProgress.entries.programmeName applicationProgress.entries.status applicationProgress.entries.submittedOn applicationProgress.entries.followUpOn evidenceRequests.entries.scope evidenceRequests.entries.programmeId evidenceRequests.entries.programmeName evidenceRequests.entries.topic createdAt updatedAt', ACCOUNT_EXPORT_LIMITS.savedItems),
        boundedRows(Lead, { user: owner, isDeleted: { $ne: true } },
            'reference name phone email stateName cityName courseInterestName collegeInterestName examInterestName message preferredTimeLabel source status ownerWithdrawnAt consent.given consent.givenAt consent.textVersion createdAt updatedAt',
            ACCOUNT_EXPORT_LIMITS.enquiries),
        // No meeting/access URL, staff notes, staff-authored summary/reason,
        // lead/counsellor internal IDs, idempotency key or delivery payload.
        boundedRows(CounsellingBooking, { user: owner },
            'reference type mode studentName phone email stateName cityName courseInterest counsellorName scheduledAt durationMinutes timezone preferredTimeLabel status isPaid fee paymentStatus rescheduledFrom rescheduleCount feedback.rating feedback.comment feedback.submittedAt createdAt updatedAt',
            ACCOUNT_EXPORT_LIMITS.counsellingBookings),
        boundedPredictions(owner),
        boundedRows(LoanCalculation, { user: owner },
            'courseFee loanAmount interestRate tenureMonths moratoriumMonths processingFeePercent emi totalInterest totalRepayment createdAt updatedAt',
            ACCOUNT_EXPORT_LIMITS.loanCalculations),
        boundedRows(Review, { user: owner, isDeleted: { $ne: true } },
            'collegeName collegeSlug authorName isAnonymous courseName passingYear title reviewText pros cons ratings.overall ratings.placement ratings.faculty ratings.infrastructure ratings.campusLife ratings.valueForMoney moderationStatus createdAt updatedAt',
            ACCOUNT_EXPORT_LIMITS.reviews),
        boundedRows(Comparison, { user: owner }, 'collegeSlugs title shareExpiresAt shareRevokedAt createdAt updatedAt', ACCOUNT_EXPORT_LIMITS.comparisons),
        // Metadata of only already-visible account inbox rows. Never export
        // freeform bodies/action links or external delivery payloads.
        boundedRows(Notification, { user: owner, audience: 'user', channel: 'in_app', state: 'sent' },
            'event createdAt sentAt readAt', ACCOUNT_EXPORT_LIMITS.inAppNotificationHistory),
    ]);

    // A close/reset/admin mailbox change during the read invalidates delivery
    // of this account snapshot. No data is logged on a stale/failing check.
    const stillCurrent = await User.exists({
        _id: owner, status: 'active', isDeleted: { $ne: true }, ...notSelfClosedAccountFilter(), email: account.email,
        ...(version === 0 ? { $or: [{ credentialVersion: 0 }, { credentialVersion: { $exists: false } }] } : { credentialVersion: version }),
    }).maxTimeMS(4_000).exec();
    if (!stillCurrent) throw new Error('Account changed during export; refresh and try again.');

    return {
        account,
        sections: { savedItems, enquiries, counsellingBookings, predictionRuns, loanCalculations, reviews, comparisons, inAppNotificationHistory },
    };
}
