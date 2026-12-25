import 'server-only';
import { Types } from 'mongoose';
import { ANALYTICS_EVENTS } from '@/lib/analytics/events';
import { createAnalyticsEvent, createAnalyticsEvents, createSearchQueries } from '@/db/repositories/system.repository';
import { isSearchAnalyticsEvent, safeAnalyticsPath, safeAnalyticsReferrer, safeSearchAnalyticsProperties, searchAnalyticsTopic } from '@/lib/search-privacy';
import { logger } from '@/lib/logger';
import { isIntakeAnalyticsEvent, safeIntakeAnalyticsProperties } from '@/lib/intake-analytics-privacy';
import { isShortlistAnalyticsEvent, safeShortlistAnalyticsProperties } from '@/lib/shortlist-analytics-privacy';

export interface RecordEventInput {
    name: string;
    path?: string;
    entityType?: string;
    entityId?: string;
    entitySlug?: string;
    referrer?: string;
    anonymousId?: string;
    sessionId?: string;
    device?: 'mobile' | 'tablet' | 'desktop';
    properties?: Record<string, unknown>;
    userId?: string;
}

function analyticsRow(input: RecordEventInput): Record<string, unknown> {
    // Protect older clients and direct public API callers as well as the new UI.
    if (isSearchAnalyticsEvent(input.name)) {
        return { name: input.name, properties: safeSearchAnalyticsProperties(input.name, input.properties) };
    }
    if (isIntakeAnalyticsEvent(input.name)) return { name: input.name, properties: safeIntakeAnalyticsProperties(input.name, input.properties) };
    if (isShortlistAnalyticsEvent(input.name)) return { name: input.name, properties: safeShortlistAnalyticsProperties(input.name, input.properties) };
    return {
        name: input.name,
        path: safeAnalyticsPath(input.path),
        entityType: input.entityType,
        entityId:
            input.entityId && Types.ObjectId.isValid(input.entityId)
                ? new Types.ObjectId(input.entityId)
                : undefined,
        entitySlug: input.entitySlug,
        referrer: safeAnalyticsReferrer(input.referrer),
        user: input.userId && Types.ObjectId.isValid(input.userId) ? input.userId : undefined,
        anonymousId: input.anonymousId,
        sessionId: input.sessionId,
        device: input.device,
        properties: input.properties,
    };
}

// Search insights remain anonymous even when analytics resolves a signed-in actor.
// Only new autocomplete events carry the marker. Older tabs log at the GET endpoint.
export async function recordAutocompleteQueries(events: readonly RecordEventInput[]): Promise<void> {
    const rows = events.flatMap(({ name, properties }) => {
        if (name !== ANALYTICS_EVENTS.search && name !== ANALYTICS_EVENTS.searchZeroResults) return [];
        if (properties?.scope !== 'autocomplete' || typeof properties.term !== 'string') return [];
        const rawTerm = properties.term.trim();
        const term = searchAnalyticsTopic(rawTerm);
        const resultCount = properties.results;
        if (rawTerm.length < 2 || typeof resultCount !== 'number' || !Number.isInteger(resultCount) ||
            resultCount < 0 || resultCount > 45 ||
            (resultCount === 0) !== (name === ANALYTICS_EVENTS.searchZeroResults)) return [];
        return [{
            term, normalizedTerm: term.toLowerCase(), resultCount, zeroResults: resultCount === 0,
            scope: 'autocomplete',
        }];
    });
    if (rows.length) await createSearchQueries(rows);
}

export async function recordAnalyticsEvent(input: RecordEventInput): Promise<void> {
    try {
        await createAnalyticsEvent(analyticsRow(input));
    } catch {
        logger.warn('analytics.record_failed');
    }
}

/** Store a browser batch using a single unordered write. */
export async function recordAnalyticsEvents(inputs: readonly RecordEventInput[]): Promise<void> {
    try {
        await createAnalyticsEvents(inputs.map(analyticsRow));
    } catch {
        // Some rows may already have been inserted when an unordered write fails.
        logger.warn('analytics.batch_record_failed');
    }
}

/** Load only the counter repository for the content view being recorded. */
export async function incrementViewCount(
    entity: 'college' | 'course' | 'exam' | 'article',
    id: string,
): Promise<void> {
    try {
        switch (entity) {
            case 'college': {
                const { incrementCollegeViewCount } = await import('@/db/repositories/college.repository');
                await incrementCollegeViewCount(id);
                break;
            }
            case 'course': {
                const { incrementCourseViewCount } = await import('@/db/repositories/course.repository');
                await incrementCourseViewCount(id);
                break;
            }
            case 'exam': {
                const { incrementExamViewCount } = await import('@/db/repositories/exam.repository');
                await incrementExamViewCount(id);
                break;
            }
            case 'article': {
                const { incrementArticleViewCount } = await import('@/db/repositories/content.repository');
                await incrementArticleViewCount(id);
                break;
            }
        }
    } catch {
        /* counters are best-effort */
    }
}
