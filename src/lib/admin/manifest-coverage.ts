import 'server-only';
import { safeCatalogueEvidenceUrl } from '@/lib/catalogue-quality';
import { DEMO_DATA_NOTICE } from '@/config/constants';
import { REVIEWED_COHORTS, classifyImportIdentity, expectedImportId, type ReviewedInstitution, type CollegeIdentity, type RankingIdentity, type ImportReviewRow } from '@/lib/admin/import-review';
import { AuthorizationError, canAll, isStaff, type SessionActor } from '@/lib/auth/rbac';
import { createRankedCollegeCandidateIndex, createRankedRankingCandidateIndex } from '@/lib/admin/import-review-index';
import neutralFirst from '../../../data/verified/official-institution-identities-1.json';
import neutralSecond from '../../../data/verified/official-institution-identities-2.json';
import neutralThird from '../../../data/verified/official-institution-identities-3.json';
import neutralFourth from '../../../data/verified/official-institution-identities-4.json';
import neutralFifth from '../../../data/verified/official-institution-identities-5.json';
import nongovernment from '../../../data/verified/official-nongovernment-institution-identities-1.json';

type NeutralInstitution = {
    sourceId: string; name: string; city: string; state: string; ownership: string; category: string; website: string;
    governmentSource: string; locationSource: string; aliases: string[]; legacyDomains: string[];
};
export type ManifestSource = { kind: 'ranked'; institution: ReviewedInstitution } | { kind: 'neutral'; institution: NeutralInstitution };
export type ManifestCohort = { key: string; label: string; file: string; retrievedOn: string; sources: ManifestSource[] };
export const MANIFEST_COHORTS: ManifestCohort[] = [
    ...REVIEWED_COHORTS.map(cohort => ({
        key: 'nirf-' + cohort.key, label: 'NIRF 2025 · cohort ' + cohort.key, file: cohort.file, retrievedOn: cohort.retrievedOn,
        sources: cohort.institutions.map(institution => ({ kind: 'ranked' as const, institution })),
    })),
    ...[neutralFirst, neutralSecond, neutralThird, neutralFourth, neutralFifth].map((cohort, index) => ({
        key: 'identity-' + (index + 1), label: 'Official rank-neutral identity · cohort ' + (index + 1), file: 'data/verified/official-institution-identities-' + (index + 1) + '.json',
        retrievedOn: cohort.retrievedOn, sources: cohort.institutions.map(institution => ({ kind: 'neutral' as const, institution })),
    })),
    { key: 'identity-nongovernment-1', label: 'Official UGC-listed private/deemed identities', file: 'data/verified/official-nongovernment-institution-identities-1.json', retrievedOn: nongovernment.retrievedOn, sources: nongovernment.institutions.map(institution => ({ kind: 'neutral' as const, institution })) },
];
export const MANIFEST_TOTAL = MANIFEST_COHORTS.reduce((sum, cohort) => sum + cohort.sources.length, 0);
export type CoverageActor = Pick<SessionActor, 'roles' | 'permissions'>;
export function requireManifestCoverage(actor: CoverageActor): void {
    if (!isStaff(actor) || !canAll(actor, ['college.read', 'college.update', 'ranking.manage'])) throw new AuthorizationError();
}
export type CoverageCollege = CollegeIdentity & {
    ownership?: string; shortName?: string; aliases?: string[]; contact?: { website?: string }; oversized?: boolean;
};
export type CoverageRanking = RankingIdentity & { oversized?: boolean };
export type CoverageState = 'published_exact' | 'protected' | 'missing' | 'conflict';
export type CoverageMatch = { id: string; status: string; deleted: boolean; expectedId: boolean; evidence: string[] };
export type CoverageRow = { source: ManifestSource; state: CoverageState; reasons: string[]; matches: CoverageMatch[]; matchedCount: number };
export type CoverageCounts = Record<CoverageState, number>;
export type CoverageReport = { cohorts: { key: string; rows: CoverageRow[]; counts: CoverageCounts }[]; counts: CoverageCounts };

const EMPTY_COUNTS = (): CoverageCounts => ({ published_exact: 0, protected: 0, missing: 0, conflict: 0 });
const idOf = (value: unknown) => /^[a-f0-9]{24}$/i.test(String(value)) ? String(value).toLowerCase() : null;
const knownStatus = (value: unknown): string => typeof value === 'string' && ['draft', 'in_review', 'scheduled', 'published', 'archived'].includes(value) ? value : 'unknown';
/** Exactly the neutral importer normalization; no distance/fuzzy or host guessing. */
const normal = (value: unknown) => String(value ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const neutralSlug = (row: NeutralInstitution) => normal(row.name + ' ' + row.city).replace(/ /g, '-').slice(0, 120);
const host = (value: unknown) => { try { return new URL(String(value)).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; } };
const domainMatch = (value: string, domain: string) => Boolean(value && domain && (value === domain || value.endsWith('.' + domain)));
const neutralMarker = (row: NeutralInstitution) => 'Official institution identity (' + row.sourceId + '): ';
const visible = (college: CoverageCollege) => college.status === 'published' && college.isDeleted !== true && college.dataSourceNote !== DEMO_DATA_NOTICE;
function matchRecord(college: CoverageCollege, sourceId: string, evidence: string[]): CoverageMatch | null {
    const id = idOf(college._id);
    return id ? { id, status: knownStatus(college.status), deleted: college.isDeleted === true, expectedId: id === expectedImportId('college:' + sourceId), evidence } : null;
}
function rankedCoverage(source: Extract<ManifestSource, { kind: 'ranked' }>, colleges: CoverageCollege[], matched: ImportReviewRow): CoverageRow {
    const institution = source.institution;
    // Retain the existing full-college lookup here; the candidate index only
    // narrows inputs to the exact identity classifier, not this read wrapper.
    const matches = matched.matched.flatMap(match => {
        const college = colleges.find(row => String(row._id) === match.id);
        const record = college && matchRecord(college, institution.sourceId, match.match);
        return record ? [record] : [];
    });
    const reasons = [...matched.reasons];
    const college = matches.length === 1 ? colleges.find(row => idOf(row._id) === matches[0].id) : undefined;
    let state: CoverageState = matched.state === 'existing' ? 'protected' : matched.state;
    if (matched.state === 'existing' && college) {
        if (college.dataSourceNote === DEMO_DATA_NOTICE) {
            state = 'conflict'; reasons.push('Exact demonstration marker is present; review the source identity, not the sample metrics.');
        } else if (college.ownership && college.ownership !== institution.ownership) {
            state = 'conflict'; reasons.push('Recorded institutional ownership differs from the reviewed source.');
        } else if (visible(college) && matched.ranking === 'matching' && college.ownership === institution.ownership) {
            state = 'published_exact'; reasons.push('Published database identity and exact active linked historical NIRF row match. Existing record remains protected from overwrite.');
        } else reasons.push('Existing record is protected; publication, ownership evidence or the exact linked ranking is incomplete.');
    } else if (matched.state === 'existing') { state = 'conflict'; reasons.push('Matching record identifier is invalid or ambiguous.'); }
    return { source, state, reasons, matches, matchedCount: matched.matched.length };
}
type NeutralCollegeFacts = { college: CoverageCollege; names: string[]; website: string; id: string | null };
type NeutralRankingFacts = { rank: CoverageRanking; name: string };
/** Pure per-snapshot normalization only. Keep every row in its original
 * order, including invalid, duplicate, archived and deleted identities. Do
 * not change ID normalization, merge records, alter evidence or cache across reads. */
function neutralSnapshotFacts(colleges: CoverageCollege[], rankings: CoverageRanking[]) {
    const collegeFacts: NeutralCollegeFacts[] = colleges.map(college => ({
        college,
        names: [college.name, college.shortName, ...(Array.isArray(college.aliases) ? college.aliases : [])].map(normal),
        website: host(college.contact?.website),
        id: idOf(college._id),
    }));
    const rankingFacts: NeutralRankingFacts[] = rankings.map(rank => ({ rank, name: normal(rank.collegeName) }));
    return { collegeFacts, rankingFacts };
}
function neutralCoverage(source: Extract<ManifestSource, { kind: 'neutral' }>, colleges: NeutralCollegeFacts[], rankings: NeutralRankingFacts[]): CoverageRow {
    const row = source.institution;
    const names = new Set([row.name, ...row.aliases].map(normal));
    const canonicalDomain = host(row.website);
    const domains = [canonicalDomain, ...row.legacyDomains];
    const slug = neutralSlug(row);
    const expectedId = expectedImportId('college:' + row.sourceId);
    const marker = neutralMarker(row);
    const hits = colleges.flatMap(({ college, names: storedNames, website, id }) => {
        const evidence = [
            ...(college.slug === slug ? ['Exact expected slug'] : []),
            ...(storedNames.some(value => names.has(value)) ? ['Exact reviewed name or alias'] : []),
            ...(domains.some(domain => domainMatch(website, domain)) ? ['Exact reviewed domain or subdomain'] : []),
            ...(typeof college.dataSourceNote === 'string' && college.dataSourceNote.includes(marker) ? ['Exact issuer source marker'] : []),
        ];
        if (id === expectedId) evidence.push('Expected import document ID');
        return evidence.length ? [{ college, evidence }] : [];
    });
    const matches = hits.flatMap(({ college, evidence }) => {
        const result = matchRecord(college, row.sourceId, evidence);
        return result ? [result] : [];
    });
    const relatedRanks = rankings.filter(value => names.has(value.name)).map(value => value.rank);
    const reasons: string[] = [];
    let state: CoverageState = hits.length ? 'protected' : 'missing';
    if (hits.length > 1 || hits.length !== matches.length) {
        state = 'conflict'; reasons.push('Multiple or invalid catalogue records match exact identifiers. Reconcile manually.');
    } else if (hits.length === 1) {
        const { college, evidence } = hits[0];
        const sourceNote = college.dataSourceNote ?? '';
        const recordedMarkers = [...new Set((sourceNote.match(/\((?:issuer-[a-z0-9-]+|IR-[A-Z]+-[A-Z]+-\d+)\)/g) ?? []).map(token => token.slice(1, -1)))];
        const exactIdentity = names.has(normal(college.name)) && college.cityName === row.city && college.stateName === row.state;
        const sourceLinked = sourceNote.includes(marker + row.governmentSource + '. Campus: ' + row.locationSource + '.');
        const domainLinked = domainMatch(host(safeCatalogueEvidenceUrl(college.contact?.website)), canonicalDomain);
        if (!exactIdentity || recordedMarkers.some(marker => marker !== row.sourceId) || college.dataSourceNote === DEMO_DATA_NOTICE
            || (college.ownership && college.ownership !== row.ownership) || evidence.every(item => item === 'Expected import document ID')) {
            state = 'conflict'; reasons.push('An exact identifier matched, but current name, campus, ownership or source identity differs or is incomplete.');
        } else if (relatedRanks.some(rank => idOf(rank.college) !== idOf(college._id))) {
            state = 'conflict'; reasons.push('An exact reviewed name matches a ranking attached to another or unknown institution.');
        } else if (visible(college) && sourceLinked && domainLinked && college.ownership === row.ownership) {
            state = 'published_exact'; reasons.push('Published database identity, canonical issuer domain and exact source note links match. No ranking claim is established by this cohort.');
        } else reasons.push('Existing identity remains protected; it may be unpublished, archived, or missing the exact source note/domain/ownership evidence.');
        if (relatedRanks.length) reasons.push('Existing ranking evidence is preserved. This rank-neutral manifest does not validate its values.');
    } else if (relatedRanks.length) {
        state = 'conflict'; reasons.push('An exact reviewed name matches an existing ranking but no college identity was found.');
    } else reasons.push('No exact matching institution identity or ranking name in the bounded snapshot. This is not an importer dry run.');
    return { source, state, reasons, matches, matchedCount: hits.length };
}

/** Complete bounded projections only; classify exact collisions across cohorts too. */
export function buildManifestCoverage(colleges: CoverageCollege[], rankings: CoverageRanking[]): CoverageReport {
    const { collegeFacts, rankingFacts } = neutralSnapshotFacts(colleges, rankings);
    const selectRankedColleges = createRankedCollegeCandidateIndex(colleges, REVIEWED_COHORTS.flatMap(cohort => cohort.institutions));
    const selectRankings = createRankedRankingCandidateIndex(rankings);
    const cohorts = MANIFEST_COHORTS.map(cohort => ({
        key: cohort.key, counts: EMPTY_COUNTS(), rows: cohort.sources.map(source => {
            if (source.kind === 'neutral') return neutralCoverage(source, collegeFacts, rankingFacts);
            const candidates = selectRankedColleges(source.institution);
            const matched = classifyImportIdentity(source.institution, candidates, selectRankings(source.institution, candidates));
            return rankedCoverage(source, colleges, matched);
        }),
    }));
    const matchedById = new Map<string, CoverageRow[]>();
    for (const cohort of cohorts) for (const row of cohort.rows) for (const match of row.matches) {
        matchedById.set(match.id, [...(matchedById.get(match.id) ?? []), row]);
    }
    for (const rows of matchedById.values()) if (new Set(rows.map(row => row.source.institution.sourceId)).size > 1) {
        for (const row of rows) {
            row.state = 'conflict';
            if (!row.reasons.includes('One stored institution matches more than one reviewed source identity.')) row.reasons.push('One stored institution matches more than one reviewed source identity.');
        }
    }
    const counts = EMPTY_COUNTS();
    for (const cohort of cohorts) for (const row of cohort.rows) {
        cohort.counts[row.state]++; counts[row.state]++;
        // Classifications use all exact matches; retain five editor links only.
        row.matches = row.matches.slice(0, 5);
    }
    return { cohorts, counts };
}
