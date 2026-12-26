import 'server-only';
import { createHash } from 'node:crypto';
import { validPublicEvidenceUrl } from '@/lib/public-evidence-url';
import feeBatch1 from '../../data/verified/programme-fee-evidence-1.json';
import feeBatch2 from '../../data/verified/programme-fee-evidence-2.json';
import { isFeeCohort3Row, loadFeeCohort3, matchesFeeCohort3Profile, matchesReviewedFeeInstitution } from './programme-fee-cohort3';
import {
    isOfficialFeeEvidenceUrl,
    programmeFeeDatasetSchema,
    storedFeeScheduleListSchema,
    type ProgrammeFeeSchedule,
    type StoredProgrammeFeeSchedule,
} from '@/lib/programme-fee-evidence';

export interface FeeInstitution {
    name: string;
    slug: string;
    cityName?: string;
    stateName?: string;
    ownership?: string | null;
    dataSourceNote?: string;
    status?: string;
    isDeleted?: boolean;
    contact?: { website?: string | null };
}
export interface FeeRelation {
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
export function storedProgrammeFeeEvidence(row: ProgrammeFeeSchedule): StoredProgrammeFeeSchedule {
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
const reviewedById = new Map<string, string | null>();
const reviewedCampuses = new Map<string, Set<string>>();
for (const row of [...sourceBatches, ...loadFeeCohort3()]) {
    const key = row.sourceId + '\0' + row.programmeName + '\0' + row.programmeSourceUrl;
    scheduleIndex.set(key, [...(scheduleIndex.get(key) ?? []), row]);
    if(row.campus){const campuses=reviewedCampuses.get(row.sourceId)??new Set<string>();campuses.add(row.campus);reviewedCampuses.set(row.sourceId,campuses);}
    const evidence=storedProgrammeFeeEvidence(row);
    reviewedById.set(evidence.evidenceId,reviewedById.has(evidence.evidenceId)?null:evidence.evidenceHash);
}

/** The content hash is an integrity check, not a signature or independently
 * verified fee quotation. A known reviewed source scope cannot be replaced by
 * newly hashed conflicting figures without reconciling the source manifest.
 * An otherwise valid independently sourced later/different scope is recorded
 * evidence only. */
export function validStoredProgrammeFeeIntegrity(row:StoredProgrammeFeeSchedule):boolean {
    const { evidenceId, evidenceHash, ...source }=row;
    const expected=storedProgrammeFeeEvidence(source);
    if(expected.evidenceId!==evidenceId||expected.evidenceHash!==evidenceHash
        ||!validPublicEvidenceUrl(row.sourceUrl)||!validPublicEvidenceUrl(row.programmeSourceUrl)
        ||!isOfficialFeeEvidenceUrl(row.sourceUrl,row.sourceId)||!isOfficialFeeEvidenceUrl(row.programmeSourceUrl,row.sourceId))return false;
    if(row.retrievedOn<'2000-01-01'||row.retrievedOn>new Date(Date.now()+330*60_000).toISOString().slice(0,10))return false;
    if(reviewedById.has(evidenceId))return reviewedById.get(evidenceId)===evidenceHash;
    // A new cycle may have an independent recorded source, but an unknown
    // campus qualifier cannot be silently attached to this historic identity.
    return !row.campus||Boolean(reviewedCampuses.get(row.sourceId)?.has(row.campus));
}
export function isReviewedProgrammeFeeEvidence(row:StoredProgrammeFeeSchedule):boolean {
    return validStoredProgrammeFeeIntegrity(row)&&reviewedById.get(row.evidenceId)===row.evidenceHash;
}

export function resolveProgrammeFeeSchedules(college: FeeInstitution, relation: FeeRelation): {
    schedules: StoredProgrammeFeeSchedule[]; snapshot: boolean;
} {
    const provenance = relation.provenance;
    if (!provenance?.sourceId || !provenance.programmeSourceUrl
        || (relation.status && relation.status !== 'active')
        || (college.status && college.status !== 'published') || college.isDeleted === true) return { schedules: [], snapshot: false };

    // A present field, including an explicit empty/invalid value, is an editor
    // decision. Never replace it with a static source or label it verified.
    if (relation.feeEvidence !== undefined) {
        const parsed = storedFeeScheduleListSchema.safeParse(relation.feeEvidence);
        if(!parsed.success || relation.status!=='active' || relation.collegeSlug!==college.slug
            || relation.collegeName!==college.name)return {schedules:[],snapshot:false};
        return { snapshot: false, schedules: parsed.data.filter(row =>
            row.programmeName === relation.courseName && row.sourceId === provenance.sourceId
            && row.programmeSourceUrl === provenance.programmeSourceUrl
            && validStoredProgrammeFeeIntegrity(row)
            && matchesReviewedFeeInstitution(college,row)
            && (!isFeeCohort3Row(row)||matchesFeeCohort3Profile(college,relation,row)),
        ) };
    }

    if ((relation.collegeSlug && relation.collegeSlug !== college.slug) || (relation.collegeName && relation.collegeName !== college.name)) return { schedules: [], snapshot: false };
    const key = provenance.sourceId + '\0' + relation.courseName + '\0' + provenance.programmeSourceUrl;
    const candidates = (scheduleIndex.get(key) ?? []).filter(row => isFeeCohort3Row(row)
        ? matchesFeeCohort3Profile(college, relation, row)
        : matchesReviewedFeeInstitution(college, row)).map(storedProgrammeFeeEvidence);
    const unique = new Map(candidates.map(row => [row.evidenceId, row]));
    // Conflicting duplicate schedules must remain unavailable, rather than
    // picking an arbitrary academic-period document.
    if (unique.size !== candidates.length) return { schedules: [], snapshot: false };
    const valid = storedFeeScheduleListSchema.safeParse(candidates);
    const schedules=valid.success?valid.data.filter(validStoredProgrammeFeeIntegrity):[];
    return { schedules, snapshot: schedules.length>0 };
}
