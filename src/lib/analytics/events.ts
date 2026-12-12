/** Canonical analytics event names. Shared by client trackers and server aggregation. */
export const ANALYTICS_EVENTS = {
    pageView: 'page_view',
    search: 'search',
    searchZeroResults: 'search_zero_results',
    searchResultClick: 'search_result_click',
    collegeView: 'college_view',
    courseView: 'course_view',
    examView: 'exam_view',
    articleView: 'article_view',
    predictorStart: 'predictor_start',
    predictorComplete: 'predictor_complete',
    counsellingFormStart: 'counselling_form_start',
    counsellingFormSubmit: 'counselling_form_submit',
    bookingCreated: 'booking_created',
    whatsappClick: 'whatsapp_click',
    phoneClick: 'phone_click',
    brochureDownload: 'brochure_download',
    collegeCompare: 'college_compare',
    collegeSave: 'college_save',
    leadConverted: 'lead_converted',
    loanCalculated: 'loan_calculated',
    aiMessage: 'ai_message',
    newsletterSubscribe: 'newsletter_subscribe',
} as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS];

export const MAX_ANALYTICS_BATCH_EVENTS = 10;

export interface AnalyticsPayload {
    name: AnalyticsEventName | string;
    path?: string;
    entityType?: string;
    entityId?: string;
    entitySlug?: string;
    properties?: Record<string, string | number | boolean | null | undefined>;
}

export function contentViewEntity(name: string): 'college' | 'course' | 'exam' | 'article' | null {
    switch (name) {
        case ANALYTICS_EVENTS.collegeView: return 'college';
        case ANALYTICS_EVENTS.courseView: return 'course';
        case ANALYTICS_EVENTS.examView: return 'exam';
        case ANALYTICS_EVENTS.articleView: return 'article';
        default: return null;
    }
}

/** Only combine one page event and one counted content view for the same path. */
type NavigationEvent = Pick<AnalyticsPayload, 'name' | 'path' | 'entityType' | 'entityId'>;

export function isNavigationPair(first: NavigationEvent, second: NavigationEvent): boolean {
    const page = first.name === ANALYTICS_EVENTS.pageView ? first : second;
    const content = page === first ? second : first;
    const entity = contentViewEntity(content.name);
    return page.name === ANALYTICS_EVENTS.pageView &&
        entity !== null &&
        content.entityType === entity &&
        Boolean(content.entityId) &&
        typeof page.path === 'string' &&
        typeof content.path === 'string' &&
        page.path.startsWith('/') &&
        page.path.split('?', 1)[0] === content.path;
}
