import { hasEngineering2027ScheduleRow } from './engineering-2027';
import { isUnverifiedCat2027HomeDate } from './cat-2027';
import { isUnverifiedOrReplaced2027HomeDate } from './exam-calendar-2027';

interface CalendarRow {
    examShortName: string;
    examYear: number;
    isKeyDate?: boolean;
}

export function isHomeCalendarRowEligible(row: CalendarRow): boolean {
    // The raw calendar has no source field. Withhold exact cycles whose dates
    // are unverified or whose official updates are maintained on the exam pages.
    return !isUnverifiedCat2027HomeDate(row) && !isUnverifiedOrReplaced2027HomeDate(row)
        && !hasEngineering2027ScheduleRow(row)
        && !(row.examYear === 2027 && ['XAT', 'NIMCET'].includes(row.examShortName));
}

export function selectHomeUpcomingDates<T extends CalendarRow>(
    rows: readonly T[],
    { limit, keyDatesOnly }: { limit: number; keyDatesOnly: boolean },
): T[] {
    const eligible = rows.filter(isHomeCalendarRowEligible);
    const keyDates = keyDatesOnly ? eligible.filter((row) => row.isKeyDate) : eligible;
    return (keyDates.length > 0 ? keyDates : eligible).slice(0, limit);
}
