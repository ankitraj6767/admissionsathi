import 'server-only';
import { createHash } from 'node:crypto';
import raw from '../../data/verified/ugc-institution-programme-candidates-cohort1.json';
import raw2 from '../../data/verified/ugc-institution-programme-candidates-cohort2.json';
import raw3 from '../../data/verified/ugc-institution-programme-candidates-cohort3.json';
import raw4 from '../../data/verified/ugc-institution-programme-candidates-cohort4.json';
import raw5 from '../../data/verified/ugc-institution-programme-candidates-cohort5.json';
import raw6 from '../../data/verified/ugc-institution-programme-candidates-cohort6.json';
import raw7 from '../../data/verified/ugc-institution-programme-candidates-cohort7.json';
import raw8 from '../../data/verified/ugc-institution-programme-candidates-cohort8.json';
import raw9 from '../../data/verified/ugc-institution-programme-candidates-cohort9.json';
import raw10 from '../../data/verified/ugc-institution-programme-candidates-cohort10.json';
import { getUgcRegistrySourceRecord, UGC_REGISTRY_SOURCE, ugcRegistryDetailHref, type UgcRegistryRecord } from './ugc-registry-data';

const digest = 'b7032ae5ca9bd6646d9b6a8675e0c45ee1b463851449aaf8be81a2cc48fe26e5';
const digest2 = '4082bc7d2da90d95291b8ca4cec2fd59ec98d5ff9dcb01299578d06abedef637';
const digest3 = 'cc1fa76e0e866cefd3b62995cde293d3dc21a8d0bb9ad39609ed47599138ea79';
const digest4 = '88a4aa94af3a6cdda392285125e4d45c16cbf548d00bca383e3b6f33d83e80d7';
const digest5 = '467ebe812fd7c03af451dda2cc257b0d5b0613558e42ee67b72bb24eb2cf8b0a';
const digest6 = 'cd145eae6a4989d2ec9e6cb32ab0ec550260b67922f3cdaeaa2e9d8a686d42fd';
const digest7 = '26872b27408de766d9fbfdf32e3f58fca57d3a90db6afb898d7c32eebd64507f';
const digest8 = '1eaf2d4a37d701c4ca18acc2e5c4726a1a4aa5463cc12b94eff998da5f3cb13e';
const digest9 = '1940a2df2b5bcdb166d21ab0026f802d0b4d9468889d5cfb5ae9c7770d301956';
const digest10 = 'f4598fac4653337326eb91aa4bcab42b58be43681e29c67a07ee6fe5b6109009';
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

/** Independent hash pin for the second reviewed source cohort; first pin is unchanged. */
export function validateUgcProgrammeCandidateManifest2(input: unknown): typeof raw2 {
    const serialized=JSON.stringify(input);
    if (!serialized || createHash('sha256').update(serialized).digest('hex') !== digest2) throw new Error('Unreviewed UGC programme candidate snapshot cohort 2');
    return structuredClone(raw2);
}

/** Independent pin for cohort 3; earlier reviewed snapshots are unchanged. */
export function validateUgcProgrammeCandidateManifest3(input: unknown): typeof raw3 {
    const serialized=JSON.stringify(input);
    if (!serialized || createHash('sha256').update(serialized).digest('hex') !== digest3) throw new Error('Unreviewed UGC programme candidate snapshot cohort 3');
    return structuredClone(raw3);
}

/** Independent pin for cohort 4; no earlier manifest or hash changed. */
export function validateUgcProgrammeCandidateManifest4(input: unknown): typeof raw4 {
    const serialized=JSON.stringify(input);
    if (!serialized || createHash('sha256').update(serialized).digest('hex') !== digest4) throw new Error('Unreviewed UGC programme candidate snapshot cohort 4');
    return structuredClone(raw4);
}

/** Independent pin for cohort 5; no earlier manifest or hash changed. */
export function validateUgcProgrammeCandidateManifest5(input: unknown): typeof raw5 {
    const serialized=JSON.stringify(input);
    if (!serialized || createHash('sha256').update(serialized).digest('hex') !== digest5) throw new Error('Unreviewed UGC programme candidate snapshot cohort 5');
    return structuredClone(raw5);
}

/** Independent pin for cohort 6; no earlier manifest or hash changed. */
export function validateUgcProgrammeCandidateManifest6(input: unknown): typeof raw6 {
    const serialized=JSON.stringify(input);
    if (!serialized || createHash('sha256').update(serialized).digest('hex') !== digest6) throw new Error('Unreviewed UGC programme candidate snapshot cohort 6');
    return structuredClone(raw6);
}

/** Independent pin for cohort 7; no earlier manifest or hash changed. */
export function validateUgcProgrammeCandidateManifest7(input: unknown): typeof raw7 {
    const serialized=JSON.stringify(input);
    if (!serialized || createHash('sha256').update(serialized).digest('hex') !== digest7) throw new Error('Unreviewed UGC programme candidate snapshot cohort 7');
    return structuredClone(raw7);
}

/** Independent pin for cohort 8; no earlier manifest or hash changed. */
export function validateUgcProgrammeCandidateManifest8(input: unknown): typeof raw8 {
    const serialized=JSON.stringify(input);
    if (!serialized || createHash('sha256').update(serialized).digest('hex') !== digest8) throw new Error('Unreviewed UGC programme candidate snapshot cohort 8');
    return structuredClone(raw8);
}

/** Independent pin for cohort 9; no earlier manifest or hash changed. */
export function validateUgcProgrammeCandidateManifest9(input: unknown): typeof raw9 {
    const serialized=JSON.stringify(input);
    if (!serialized || createHash('sha256').update(serialized).digest('hex') !== digest9) throw new Error('Unreviewed UGC programme candidate snapshot cohort 9');
    return structuredClone(raw9);
}

/** Independent pin for cohort 10; no earlier manifest or hash changed. */
export function validateUgcProgrammeCandidateManifest10(input: unknown): typeof raw10 {
    const serialized=JSON.stringify(input);
    if (!serialized || createHash('sha256').update(serialized).digest('hex') !== digest10) throw new Error('Unreviewed UGC programme candidate snapshot cohort 10');
    return structuredClone(raw10);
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
const seenIds = new Set<string>();
const manifest2 = validateUgcProgrammeCandidateManifest2(raw2);
const manifest3 = validateUgcProgrammeCandidateManifest3(raw3);
const manifest4 = validateUgcProgrammeCandidateManifest4(raw4);
const manifest5 = validateUgcProgrammeCandidateManifest5(raw5);
const manifest6 = validateUgcProgrammeCandidateManifest6(raw6);
const manifest7 = validateUgcProgrammeCandidateManifest7(raw7);
const manifest8 = validateUgcProgrammeCandidateManifest8(raw8);
const manifest9 = validateUgcProgrammeCandidateManifest9(raw9);
const manifest10 = validateUgcProgrammeCandidateManifest10(raw10);
for (const candidate of [...manifest.institutions,...manifest2.institutions,...manifest3.institutions,...manifest4.institutions,...manifest5.institutions,...manifest6.institutions,...manifest7.institutions,...manifest8.institutions,...manifest9.institutions,...manifest10.institutions]) {
    if (seenIds.has(candidate.candidateId)) duplicateIds.add(candidate.candidateId);
    seenIds.add(candidate.candidateId);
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
