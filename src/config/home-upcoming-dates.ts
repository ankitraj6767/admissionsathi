import { examDateSource } from '@/lib/exam-calendar-display';
import { hasEngineering2027ScheduleRow } from './engineering-2027';
import { isUnverifiedCat2027HomeDate } from './cat-2027';
import { isUnverifiedOrReplaced2027HomeDate } from './exam-calendar-2027';

interface CalendarRow {
    examShortName: string;
    examYear: number;
    isKeyDate?: boolean;
    event?: string;
    description?: string;
    sourceUrl?: string;
    sourceRetrievedAt?: Date | string;
    startDate?: Date | string;
    endDate?: Date | string;
}

export function isHomeCalendarRowEligible(row: CalendarRow): boolean {
    if (/\b(?:demo(?:nstration)?|illustrative|synthetic)\b/i.test(row.description ?? '')) return false;
    const source = row.event ? examDateSource({...row,event:row.event}) : null;
    if (source?.kind === 'legacy') return true;
    // Unsourced calendar rows retain historical safeguards. Withhold exact cycles whose dates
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


/** The indexed homepage read includes the current India calendar day, not
 * only instants later than now. Date-only notices must not disappear at 00:00. */
export function homeExamDayStart(now:Date):Date {
    const day=86_400_000,offset=330*60_000;
    return new Date(Math.floor((now.getTime()+offset)/day)*day-offset);
}
