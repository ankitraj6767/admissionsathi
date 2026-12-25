import { ANALYTICS_EVENTS } from '@/lib/analytics/events';
import { LEAD_SOURCES } from '@/config/constants';

export function isIntakeAnalyticsEvent(name: string): boolean {
    return name === ANALYTICS_EVENTS.counsellingFormStart || name === ANALYTICS_EVENTS.counsellingFormSubmit || name === ANALYTICS_EVENTS.bookingCreated;
}

/** Aggregated form usage only. No CRM receipts, identity, contacts or free text. */
export function safeIntakeAnalyticsProperties(name: string, props: Record<string, unknown> | undefined): Record<string, string> {
    if (name === ANALYTICS_EVENTS.bookingCreated) {
        const type = ['career', 'college', 'course', 'loan', 'general'].find(value => props?.type === value);
        return type ? { type } : {};
    }
    const source = LEAD_SOURCES.find(value => props?.source === value && !['admin_manual','newsletter','predictor_submission'].includes(value));
    return source ? { source } : {};
}
