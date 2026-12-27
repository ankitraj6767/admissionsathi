import 'server-only';
import { createHash } from 'node:crypto';
import raw from '../../data/verified/ugc-institution-programme-candidates-cohort1.json';
import { getUgcRegistrySourceRecord, UGC_REGISTRY_SOURCE, ugcRegistryDetailHref, type UgcRegistryRecord } from './ugc-registry-data';

const digest = 'b7032ae5ca9bd6646d9b6a8675e0c45ee1b463851449aaf8be81a2cc48fe26e5';
export const UGC_REVIEWED_PROGRAMME_SECTION = 'reviewed-university-programme-references';
type Manifest = typeof raw;
type Programme = { title: string; academicCycle: string; sourceUrl: string; scope: string; durationLabel?: string; admissionRouteNote?: string; additionalSources?: string[] };
type Candidate = Omit<Manifest['institutions'][number], 'programmes'> & { programmes: Programme[] };

/** Pin programme labels, scope, literal source URLs and exact registry bridge together. */
export function validateUgcProgrammeCandidateManifest(input: unknown): Manifest {
    const serialized = JSON.stringify(input);
    if (!serialized || createHash('sha256').update(serialized).digest('hex') !== digest) throw new Error('Unreviewed UGC programme candidate snapshot');
    return structuredClone(raw);
}

function matchesRegistryRow(candidate: Candidate, row: Readonly<UgcRegistryRecord>, retrievedOn: unknown): boolean {
    if (row.kind !== 'university' || retrievedOn !== candidate.registrySnapshot || retrievedOn !== UGC_REGISTRY_SOURCE.retrievedOn) return false;
    const [sourceRow,name,address,pincode,state,status,universityType,websiteListed] = candidate.registryRawRow;
    const sourceParts = UGC_REGISTRY_SOURCE.parts.filter(part => part.kind === 'universities' && part.file === candidate.registryFile && part.sha256 === candidate.registryFileSha256);
    return sourceParts.length === 1 && candidate.registrySource === UGC_REGISTRY_SOURCE.sources.universityTable &&
        candidate.registryRowId === sourceRow && candidate.candidateId === 'ugc-university-' + sourceRow &&
        row.sourceId === candidate.candidateId && row.sourceRow === sourceRow &&
        row.name === name && row.address === address && row.pincode === pincode && row.state === state &&
        row.status === status && row.universityType === universityType && row.websiteListed === websiteListed;
}

const manifest = validateUgcProgrammeCandidateManifest(raw);
const candidates = new Map<string, Candidate>();
const duplicateIds = new Set<string>();
for (const candidate of manifest.institutions) {
    if (candidates.has(candidate.candidateId)) duplicateIds.add(candidate.candidateId);
    const row = getUgcRegistrySourceRecord('university', candidate.candidateId);
    if (row && candidate.candidateId !== 'ugc-university-4' && matchesRegistryRow(candidate, row, UGC_REGISTRY_SOURCE.retrievedOn)) candidates.set(candidate.candidateId,candidate);
}
for (const id of duplicateIds) candidates.delete(id);

function match(row: Readonly<UgcRegistryRecord>, retrievedOn: unknown): Candidate | null {
    const candidate = candidates.get(row.sourceId);
    return candidate && matchesRegistryRow(candidate,row,retrievedOn) ? candidate : null;
}

/** Exact reviewed source context only. Never accepts a College, alias or guessed name. */
export function matchUgcRegistryProgrammeCandidate(row: Readonly<UgcRegistryRecord>, retrievedOn: unknown): Candidate | null {
    const candidate = match(row,retrievedOn);
    return candidate ? structuredClone(candidate) : null;
}

/** Lightweight bounded discoverability on the existing UGC card; no programme data in catalogue links. */
export function ugcRegistryProgrammeCandidateLink(row: Readonly<UgcRegistryRecord>, retrievedOn: unknown) {
    const candidate = match(row,retrievedOn);
    const href = candidate ? ugcRegistryDetailHref(row) : null;
    return candidate && href ? { href: href + '#' + UGC_REVIEWED_PROGRAMME_SECTION, count: candidate.programmes.length } : null;
}
