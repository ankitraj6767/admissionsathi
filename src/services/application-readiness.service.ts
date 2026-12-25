import 'server-only';
import { readSavedReadinessPage } from '@/db/repositories/application-readiness.repository';
import type { ReadinessSavedCollege, ReadinessLiveCollege } from '@/db/repositories/application-readiness.repository';
import { dashboardWebLink } from '@/lib/dashboard-presentation';
import { indianCalendarDay, readinessCollegeSlug, readinessMilestonePeriod } from '@/lib/application-readiness';
import { institutionAdmissionNotices, institutionAdmissionNoticesReviewedOn } from '@/lib/institution-admission-notices';
import { matchReviewedProgrammeInstitution } from '@/lib/programme-reference-fallback';
import { formatInstitutionAdmissionTiming, INSTITUTION_NOTICE_CERTAINTY } from '@/lib/institution-admission-notice-filter';
import { readinessCalendarChoicesForNotice, uniqueReadinessCalendarChoices } from '@/lib/readiness-notice-calendar';
import { readinessNoteRevision } from '@/lib/readiness-note';
import { logger } from '@/lib/logger';

export function presentReadinessCollege(saved: ReadinessSavedCollege, college: ReadinessLiveCollege | undefined, today: string) {
    const note = typeof saved.note === 'string' ? saved.note : '';
    const shared = { id: String(saved._id), note, noteRevision: readinessNoteRevision(saved.note) };
    const slug = readinessCollegeSlug(college?.slug);
    if (!college || !slug || String(college._id) !== String(saved.entityId) || college.status !== 'published' || college.isDeleted === true) {
        // Denormalized display name belongs to the user's old saved record only.
        return { ...shared, available: false as const, label: saved.entityName };
    }

    const identity = matchReviewedProgrammeInstitution(college);
    const matchingNotices = identity ? institutionAdmissionNotices.filter(row =>
        row.sourceId === identity.sourceId && row.institutionName === identity.institutionName
        && row.city === identity.city && row.state === identity.state,
    ) : [];
    const notices = matchingNotices.map(row => ({
        id: row.id, programmes: row.programmes, cycle: row.cycle, kind: row.kind,
        summary: row.summary, limitation: row.limitation, sourceUrl: row.sourceUrl, sourceAccess: row.sourceAccess,
        noticeDate: row.noticeDate,
        milestones: row.milestones.map(milestone => ({
            label: milestone.label,
            timingLabel: formatInstitutionAdmissionTiming(milestone.timing),
            certainty: milestone.certainty,
            certaintyLabel: INSTITUTION_NOTICE_CERTAINTY[milestone.certainty],
            period: readinessMilestonePeriod(milestone.timing, today),
        })),
    }));
    const calendarChoices = matchingNotices.flatMap(row => readinessCalendarChoicesForNotice(row, institutionAdmissionNoticesReviewedOn));
    const programmeRows = Array.isArray(college.currentProgrammes) ? college.currentProgrammes : [];
    return {
        ...shared,
        available: true as const,
        label: college.name, slug,
        location: [college.cityName, college.stateName].filter(Boolean).join(', '),
        website: dashboardWebLink(college.contact?.website),
        // Current editor-managed active programme listings precede
        // independent static issuer references. No synthetic admission status
        // or unsupported date is inferred from loosely sourced catalogue fields.
        programmes: programmeRows.slice(0, 5).map(row => ({
            id: String(row._id), name: [row.courseName, row.specializationName].filter(Boolean).join(' · '),
            level: row.level, sourceUrl: dashboardWebLink(row.provenance?.admissionsUrl),
        })),
        moreProgrammes: programmeRows.length > 5,
        notices,
        calendarChoices,
    };
}
export type ReadinessCollegeView = ReturnType<typeof presentReadinessCollege>;

export async function getApplicationReadiness(userId: string, page: number, now: Date) {
    const today = indianCalendarDay(now);
    try {
        const rows = await readSavedReadinessPage(userId, page);
        const byId = new Map(rows.colleges.map(college => [String(college._id), college]));
        const items = rows.items.map(saved => presentReadinessCollege(saved, byId.get(String(saved.entityId)), today));
        const milestones = items.flatMap(item => item.available ? item.notices.flatMap(notice => notice.milestones) : []);
        return {
            status: 'ready' as const, items, page, hasNext: rows.hasNext, today,
            futurePublished: milestones.filter(m => m.period === 'future' && m.certainty === 'published').length,
            otherUpcoming: milestones.filter(m => (m.period === 'future' && m.certainty !== 'published') || m.period === 'current-day').length,
            reviewedOn: institutionAdmissionNoticesReviewedOn,
            calendarChoices: uniqueReadinessCalendarChoices(items.flatMap(item => item.available ? item.calendarChoices : [])),
        };
    } catch {
        logger.warn('student.readiness_read_failed');
        return { status: 'unavailable' as const };
    }
}
