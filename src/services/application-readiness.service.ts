import 'server-only';
import { readSavedReadinessPage } from '@/db/repositories/application-readiness.repository';
import type { ReadinessSavedCollege, ReadinessLiveCollege } from '@/db/repositories/application-readiness.repository';
import { dashboardWebLink } from '@/lib/dashboard-presentation';
import { indianCalendarDay, readinessCollegeSlug, readinessMilestonePeriod } from '@/lib/application-readiness';
import { institutionAdmissionNoticesReviewedOn } from '@/lib/institution-admission-notices';
import { matchedCollegeAdmissionNoticeSources } from '@/lib/college-admission-notices';
import { rankNeutralTimingLabel } from '@/lib/rank-neutral-admission-notices';
import { DEMO_COLLEGE_SLUGS } from '@/config/demo-catalog';
import { DEMO_DATA_NOTICE } from '@/config/constants';
import { INSTITUTION_NOTICE_CERTAINTY } from '@/lib/institution-admission-notice-filter';
import { formatReadinessNoticeTiming, readinessCalendarChoicesForNotice, uniqueReadinessCalendarChoices } from '@/lib/readiness-notice-calendar';
import { readinessNoteRevision } from '@/lib/readiness-note';
import { ownerEvidenceResponses } from '@/services/owner-evidence-responses.service';
import type { OwnerEvidenceResponse } from '@/lib/evidence-responses';
import { parseStoredEvidenceRequests } from '@/lib/evidence-requests';
import { parseStoredApplicationProgress } from '@/lib/application-progress';
import { matchReviewedProgrammeInstitution } from '@/lib/programme-reference-fallback';
import { safeRecordedProgrammeSource } from '@/lib/programme-source-policy';
import { logger } from '@/lib/logger';

export function presentReadinessCollege(saved: ReadinessSavedCollege, college: ReadinessLiveCollege | undefined, today: string) {
    const note = typeof saved.note === 'string' ? saved.note : '';
    const shared = { id: String(saved._id), note, noteRevision: readinessNoteRevision(saved.note), applicationProgress: parseStoredApplicationProgress(saved.applicationProgress), evidenceRequests: parseStoredEvidenceRequests(saved.evidenceRequests), evidenceResponses: [] as OwnerEvidenceResponse[] | null };
    const slug = readinessCollegeSlug(college?.slug);
    if (!college || !slug || String(college._id) !== String(saved.entityId) || college.status !== 'published' || college.isDeleted === true
        || (DEMO_COLLEGE_SLUGS.includes(slug) && college.dataSourceNote === DEMO_DATA_NOTICE)) {
        // Denormalized display name belongs to the user's old saved record only.
        return { ...shared, available: false as const, label: saved.entityName };
    }

    const matching = matchedCollegeAdmissionNoticeSources(college);
    const notices = matching.map(source => {
        const row = source.notice;
        return {
            id: row.id, programmes: 'programmes' in row ? row.programmes : [row.programme], cycle: row.cycle,
            kind: 'kind' in row ? row.kind : row.campusScope,
            summary: row.summary, limitation: row.limitation, sourceUrl: row.sourceUrl,
            sourceAccess: 'sourceAccess' in row ? row.sourceAccess : 'issuer-source' as const,
            noticeDate: row.noticeDate, reviewedOn: source.reviewedOn,
            milestones: row.milestones.map(milestone => ({
                label: milestone.label,
                timingLabel: formatReadinessNoticeTiming(milestone.timing),
                certainty: milestone.certainty,
                certaintyLabel: source.family === 'institution'
                    ? INSTITUTION_NOTICE_CERTAINTY[milestone.certainty]
                    : rankNeutralTimingLabel(milestone as Parameters<typeof rankNeutralTimingLabel>[0], source.reviewedOn),
                period: readinessMilestonePeriod(milestone.timing, today),
            })),
        };
    });
    const calendarChoices = matching.flatMap(source => readinessCalendarChoicesForNotice(source.notice, source.reviewedOn));
    const programmeRows = Array.isArray(college.currentProgrammes) ? college.currentProgrammes : [];
    const identity = matchReviewedProgrammeInstitution(college);
    const progressOptions = programmeRows.slice(0,5).flatMap(row => {
        const source = row.provenance;
        if (row.publicProgramme !== true || !identity || identity.sourceId !== source?.sourceId || !/^[a-f0-9]{24}$/i.test(String(row._id))
            || !identity.programmes.some(p => p.programmeName === row.courseName && p.programmeSourceUrl === source?.programmeSourceUrl && p.admissionsUrl === source?.admissionsUrl && p.retrievedOn === source?.retrievedOn)) return [];
        const url = safeRecordedProgrammeSource(source?.programmeSourceUrl, source?.sourceId);
        return url ? [{ id: String(row._id), name: row.courseName, sourceUrl: url, href: '/colleges/' + slug + '/courses#programme-' + String(row._id) }] : [];
    });
    return {
        ...shared,
        progressOptions,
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
        const responses = await ownerEvidenceResponses(rows.items, byId, items);
        const itemsWithResponses = items.map(item => ({ ...item, evidenceResponses: responses ? responses.get(item.id) ?? [] : null }));
        const milestones = items.flatMap(item => item.available ? item.notices.flatMap(notice => notice.milestones) : []);
        return {
            status: 'ready' as const, items: itemsWithResponses, page, hasNext: rows.hasNext, today,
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
