import 'server-only';
import { Types } from 'mongoose';
import { createAnalyticsEvent, createAnalyticsEvents } from '@/db/repositories/system.repository';
import { logger } from '@/lib/logger';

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
    return {
        name: input.name,
        path: input.path,
        entityType: input.entityType,
        entityId:
            input.entityId && Types.ObjectId.isValid(input.entityId)
                ? new Types.ObjectId(input.entityId)
                : undefined,
        entitySlug: input.entitySlug,
        referrer: input.referrer,
        user: input.userId && Types.ObjectId.isValid(input.userId) ? input.userId : undefined,
        anonymousId: input.anonymousId,
        sessionId: input.sessionId,
        device: input.device,
        properties: input.properties,
    };
}

export async function recordAnalyticsEvent(input: RecordEventInput): Promise<void> {
    try {
        await createAnalyticsEvent(analyticsRow(input));
    } catch (error) {
        logger.warn('analytics.record_failed', {
            name: input.name,
            error: error instanceof Error ? error.message : String(error),
        });
    }
}

/** Store both events from one accepted navigation using a single unordered write. */
export async function recordNavigationEvents(inputs: readonly RecordEventInput[]): Promise<void> {
    try {
        await createAnalyticsEvents(inputs.map(analyticsRow));
    } catch (error) {
        // Unordered insert may have succeeded for one row. Do not replay and double-count it.
        logger.warn('analytics.navigation_record_failed', {
            error: error instanceof Error ? error.message : String(error),
        });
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
