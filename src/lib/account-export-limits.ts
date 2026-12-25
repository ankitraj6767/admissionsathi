/** Bounded newest-first local account snapshot. Section budgets leave ample
 * room for JSON framing and transport overhead on server-action responses. */
export const ACCOUNT_EXPORT_LIMITS = {
    savedItems: 500,
    enquiries: 150,
    counsellingBookings: 150,
    predictionRuns: 40,
    loanCalculations: 150,
    reviews: 60,
    comparisons: 100,
    inAppNotificationHistory: 150,
} as const;
export type AccountExportSection = keyof typeof ACCOUNT_EXPORT_LIMITS;
export const ACCOUNT_EXPORT_PREDICTION_ROWS = 25;
export const ACCOUNT_EXPORT_PROFILE_REFS = 50;
export const ACCOUNT_EXPORT_MAX_BYTES = 2_000_000;
export const ACCOUNT_EXPORT_SECTION_BYTES: Record<AccountExportSection, number> = {
    savedItems: 310_000,
    enquiries: 220_000,
    counsellingBookings: 220_000,
    predictionRuns: 470_000,
    loanCalculations: 100_000,
    reviews: 300_000,
    comparisons: 80_000,
    inAppNotificationHistory: 70_000,
};
