import 'server-only';
import { createHash } from 'node:crypto';
import feeBatch1 from '../../data/verified/programme-fee-evidence-1.json';
import feeBatch2 from '../../data/verified/programme-fee-evidence-2.json';
import { isFeeCohort3Row, loadFeeCohort3, matchesFeeCohort3Profile } from './programme-fee-cohort3';
import {
    isOfficialFeeEvidenceUrl,
    programmeFeeDatasetSchema,
    storedFeeScheduleListSchema,
    type ProgrammeFeeSchedule,
    type StoredProgrammeFeeSchedule,
} from '@/lib/programme-fee-evidence';

interface FeeInstitution {
    name: string;
    slug: string;
    cityName?: string;
    stateName?: string;
    dataSourceNote?: string;
    status?: string;
    isDeleted?: boolean;
    contact?: { website?: string | null };
}
interface FeeRelation {
    courseName: string;
    collegeSlug?: string;
    collegeName?: string;
    status?: string;
    provenance?: { sourceId?: string; programmeSourceUrl?: string; admissionsUrl?: string };
    feeEvidence?: unknown;
}

const hash = (value: string) => createHash('sha256').update(value).digest('hex');
function canonical(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(canonical);
    if (value && typeof value === 'object') {
        const row = value as Record<string, unknown>;
        return Object.fromEntries(Object.keys(row).sort().map(key => [key, canonical(row[key])]));
    }
    return value;
}
function stored(row: ProgrammeFeeSchedule): StoredProgrammeFeeSchedule {
    return { ...row,
        evidenceId: hash(JSON.stringify([row.sourceId, row.programmeName, row.academicCycle, row.campus ?? ''])),
        evidenceHash: hash(JSON.stringify(canonical(row))),
    };
}
const sourceBatches = [feeBatch1, feeBatch2].flatMap(batch => {
    const parsed = programmeFeeDatasetSchema.safeParse(batch);
    if (!parsed.success) return [];
    return parsed.data.rows.filter(row => row.retrievedOn === parsed.data.retrievedOn
        && isOfficialFeeEvidenceUrl(row.sourceUrl, row.sourceId)
        && isOfficialFeeEvidenceUrl(row.programmeSourceUrl, row.sourceId));
});
const scheduleIndex = new Map<string, ProgrammeFeeSchedule[]>();
for (const row of [...sourceBatches, ...loadFeeCohort3()]) {
    const key = row.sourceId + '\0' + row.programmeName + '\0' + row.programmeSourceUrl;
    scheduleIndex.set(key, [...(scheduleIndex.get(key) ?? []), row]);
}

function matchesInstitution(college: FeeInstitution, row: ProgrammeFeeSchedule): boolean {
    if (college.name !== row.institutionName || college.cityName !== row.city || college.stateName !== row.state
        || !college.contact?.website || !isOfficialFeeEvidenceUrl(college.contact.website, row.sourceId)) return false;
    const note = college.dataSourceNote ?? '';
    const marker = '(' + row.sourceId + ')';
    const index = note.indexOf(marker);
    if (index < 0) return false;
    const after = note.slice(index + marker.length);
    return /^(?:, |: )https:\/\/www\.nirfindia\.org\/Rankings\/2025\/[A-Za-z]+Ranking\.html(?:[\s.;]|$)/.test(after);
}

export function resolveProgrammeFeeSchedules(college: FeeInstitution, relation: FeeRelation): {
    schedules: StoredProgrammeFeeSchedule[]; snapshot: boolean;
} {
    const provenance = relation.provenance;
    if (!provenance?.sourceId || !provenance.programmeSourceUrl
        || (relation.status && relation.status !== 'active')) return { schedules: [], snapshot: false };

    // A present field, including an explicit empty/invalid value, is an editor
    // decision. Never replace it with a static source or label it verified.
    if (relation.feeEvidence !== undefined) {
        const parsed = storedFeeScheduleListSchema.safeParse(relation.feeEvidence);
        return { snapshot: false, schedules: parsed.success ? parsed.data.filter(row =>
            row.programmeName === relation.courseName && row.sourceId === provenance.sourceId
            && row.programmeSourceUrl === provenance.programmeSourceUrl,
        ) : [] };
    }

    if ((relation.collegeSlug && relation.collegeSlug !== college.slug) || (relation.collegeName && relation.collegeName !== college.name)) return { schedules: [], snapshot: false };
    const key = provenance.sourceId + '\0' + relation.courseName + '\0' + provenance.programmeSourceUrl;
    const candidates = (scheduleIndex.get(key) ?? []).filter(row => isFeeCohort3Row(row)
        ? matchesFeeCohort3Profile(college, relation, row)
        : matchesInstitution(college, row)).map(stored);
    const unique = new Map(candidates.map(row => [row.evidenceId, row]));
    // Conflicting duplicate schedules must remain unavailable, rather than
    // picking an arbitrary academic-period document.
    if (unique.size !== candidates.length) return { schedules: [], snapshot: false };
    const valid = storedFeeScheduleListSchema.safeParse(candidates);
    return { schedules: valid.success ? valid.data : [], snapshot: valid.success && valid.data.length > 0 };
}
