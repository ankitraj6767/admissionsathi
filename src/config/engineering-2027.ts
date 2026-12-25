const schedules = {
    'jee-advanced': {
        portal: 'https://jeeadv.ac.in/',
        source: 'https://jeeadv.ac.in/documents/JEEAdv2027PressRelease.pdf',
        sourceLabel: 'IIT Delhi exam date announcement',
        title: 'JEE Advanced 2027 schedule',
        registration: 'Not announced',
        exam: { iso: '2027-05-23', label: '23 May 2027' },
        notice: 'IIT Delhi has confirmed Sunday, 23 May 2027. Registration dates, paper timings and application fees have not been announced for this cycle.',
    },
    bitsat: {
        portal: 'https://admissions.bits-pilani.ac.in/FD/FD.html',
        source: null,
        sourceLabel: null,
        title: 'BITSAT 2027 schedule',
        registration: 'By 28 December 2026 (tentative)',
        exam: null,
        notice: 'BITS Pilani indicates that the application form may be available by 28 December 2026 (tentative). This is not a confirmed application opening or deadline; session dates and fees have not been verified. The 2026 timetable is for the previous cycle.',
    },
} as const;

export type Engineering2027ScheduleData = (typeof schedules)[keyof typeof schedules];

export function engineering2027Schedule(slug: string, year: number): Engineering2027ScheduleData | null {
    return year === 2027 && (slug === 'jee-advanced' || slug === 'bitsat') ? schedules[slug] : null;
}

// The homepage receives a year and short name but no slug. Withhold stale rows
// for the cycles whose public dates are now maintained in the sourced schedule.
export function hasEngineering2027ScheduleRow(row: { examYear: number; examShortName: string }) {
    const slug = row.examShortName === 'JEE Advanced' ? 'jee-advanced' : row.examShortName === 'BITSAT' ? 'bitsat' : '';
    return engineering2027Schedule(slug, row.examYear) !== null;
}
