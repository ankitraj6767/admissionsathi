import { hasEngineering2027ScheduleRow } from './engineering-2027';
import { isUnverifiedCat2027HomeDate } from './cat-2027';

interface CalendarRow {
    examShortName: string;
    examYear: number;
    isKeyDate?: boolean;
}

export function selectHomeUpcomingDates<T extends CalendarRow>(
    rows: readonly T[],
    { limit, keyDatesOnly }: { limit: number; keyDatesOnly: boolean },
): T[] {
    // The raw calendar has no source field. The XAT 2027 deadline is maintained
    // on its exam pages; no NIMCET 2027 schedule has been verified for these rows.
    const eligible = rows.filter((row) => !isUnverifiedCat2027HomeDate(row) && !hasEngineering2027ScheduleRow(row)
        && !(row.examYear === 2027 && ['XAT', 'NIMCET'].includes(row.examShortName)));
    const keyDates = keyDatesOnly ? eligible.filter((row) => row.isKeyDate) : eligible;
    return (keyDates.length > 0 ? keyDates : eligible).slice(0, limit);
}
