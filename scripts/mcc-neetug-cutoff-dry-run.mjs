/** Read-only review of the pinned official source; never opens a database or writes. */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export const MANIFEST_DIGEST = '06fdf2db5dde62686e7688e0726cc28878b70607638b4de17fd7e06bf0259169';
const PDF_SHA = '946f8102b582479151b82a72c469523f8c9ce13922378b6ba3402bedb5d1d9d5';
const SOURCE_INDEX = 'https://mcc.nic.in/document/final-allotment-result-for-round-1-of-ug-counselling-2026/';
const SOURCE_PDF = 'https://cdnbbsr.s3waas.gov.in/s3e0f7a4d0ef9b84b83b693bbf3feb8e6e/uploads/2026/08/20260824606525705.pdf';
const COURSE_MAP = [
    {
        label: 'AIIMS, New Delhi,ANSARI NAGAR EAST, AUROBINDO MARG, NEW DELHI 110029', programme: 'MBBS',
        collegeSlug: 'all-india-institute-of-medical-sciences-delhi-new-delhi', collegeName: 'All India Institute of Medical Sciences, Delhi',
        course: 'MBBS', relationCourse: 'Bachelor of Medicine and Bachelor of Surgery (M.B.B.S.)',
        sourceId: 'IR-D-N-15', programmeSourceUrl: 'https://docs.aiimsexams.ac.in/sites/Prospectus%20of%20MBBS%202025_0001.pdf#page=3',
        admissionsUrl: 'https://mcc.nic.in/ug-medical-counselling/', admissionRoute: 'NEET UG; MCC counselling',
    },
    {
        label: 'Maulana Azad Institute of Dental Sciences, New Delhi,MAMC Complex, B.S. Zafar Marg, New Delhi', programme: 'BDS',
        collegeSlug: 'maulana-azad-institute-of-dental-sciences-delhi', collegeName: 'Maulana Azad Institute of Dental Sciences',
        course: 'Bachelor of Dental Surgery (BDS)', relationCourse: 'Bachelor of Dental Surgery (BDS)',
        sourceId: 'IR-N-C-28507', programmeSourceUrl: 'https://maids.delhi.gov.in/maids/bds-course',
        admissionsUrl: 'https://maids.delhi.gov.in/notifications?page=1', admissionRoute: 'NEET UG',
    },
];
const AMBIGUOUS_CONSTITUENT = 'Dr. DY Patil Dental College and Hosp. Pune,Sant Tukaram Nagar, Pimpri, Pune - 411018';
const isInt = n => Number.isSafeInteger(n) && n > 0;
const expectedFields = ['quotaIndex','institutionIndex','programmeIndex','allottedCategoryIndex','firstRank','lastRank','firstPage','lastPage','allotmentCount'];
const inRange = (index, array) => Number.isSafeInteger(index) && index >= 0 && index < array.length;

export function validateMccManifest(bytes) {
    if (sha256(bytes) !== MANIFEST_DIGEST) throw new Error('Unreviewed manifest: exact pinned byte digest required');
    const m = JSON.parse(bytes.toString('utf8'));
    if (m.schemaVersion !== 1 || m.exam !== 'NEET UG 2026' || m.round !== 'MCC final Round 1' ||
        m.sourceSha256 !== PDF_SHA || m.sourceUrl !== SOURCE_PDF || m.sourceIndex !== SOURCE_INDEX ||
        m.sourcePages !== 1272 || m.sourceRecordCount !== 29946 || m.rows.length !== 3296 ||
        JSON.stringify(m.rowFields) !== JSON.stringify(expectedFields)) throw new Error('Unexpected issuer scope');
    const dicts = [m.quotas, m.institutionLabels, m.programmeLabels, m.allottedCategories];
    if (dicts.some(d => !Array.isArray(d) || d.some(v => typeof v !== 'string' || !v) || new Set(d).size !== d.length)) throw new Error('Invalid source dictionary');
    const keys = new Set(); let count = 0;
    for (const row of m.rows) {
        if (!Array.isArray(row) || row.length !== 9 || !dicts.every((d,i) => inRange(row[i], d)) ||
            !row.slice(4).every(isInt) || row[4] > row[5] || row[6] > row[7] || row[7] > m.sourcePages) throw new Error('Invalid source aggregate row');
        const key = JSON.stringify(row.slice(0,4));
        if (keys.has(key)) throw new Error('Duplicate source group');
        keys.add(key); count += row[8];
    }
    if (count !== 29623 || count + 275 + 48 !== m.sourceRecordCount) throw new Error('Unexpected source accounting');
    return m;
}
function matchingRelation(relation, map) {
    return relation.collegeName === map.collegeName && relation.collegeSlug === map.collegeSlug && relation.collegeSlugActual === map.collegeSlug &&
        relation.collegeIdentity === map.collegeName && relation.actualCourse === map.course &&
        relation.courseName === map.relationCourse && relation.level === 'Undergraduate' && relation.actualLevel === 'Undergraduate' &&
        relation.relationStatus === 'active' && relation.collegePublished === 'published' && relation.coursePublished === 'published' &&
        relation.collegeDeleted === false && relation.courseDeleted === false && relation.examPublished === 'published' && relation.examDeleted === false &&
        relation.examSlug === 'neet-ug' && relation.examShortName === 'NEET UG' && relation.exactExamRelation === true &&
        relation.sourceId === map.sourceId && relation.programmeSourceUrl === map.programmeSourceUrl && relation.admissionsUrl === map.admissionsUrl &&
        relation.admissionRoute === map.admissionRoute;
}
export function buildMccDryRun(manifestBytes, relations) {
    const m = validateMccManifest(manifestBytes);
    if (!Array.isArray(relations) || relations.length > 5000 || relations.some(r => !r || typeof r !== 'object' || Array.isArray(r))) throw new Error('Malformed or oversized relation snapshot');
    const reasons = { source_scope_candidate:0, exact_identity_scope_unsupported:0, ambiguous_constituent:0, no_reviewed_crosswalk:0, missing_or_stale_relation:0, ambiguous_relation:0 };
    const candidates = [];
    const matchStates = COURSE_MAP.map(map => {
        // Any additional same-scope relation is ambiguous, even if only one passes provenance.
        const scope = relations.filter(r => (r.collegeSlug === map.collegeSlug || r.collegeSlugActual === map.collegeSlug) &&
            (r.courseName === map.relationCourse || r.actualCourse === map.course));
        return {map, state:scope.length > 1 ? 'ambiguous_relation' : scope.length === 1 && matchingRelation(scope[0], map) ? 'exact' : 'missing_or_stale_relation'};
    });
    for (const row of m.rows) {
        const [q,i,p,c,firstRank,lastRank,firstPage,lastPage,allotmentCount] = row;
        const institutionLabel = m.institutionLabels[i], programme = m.programmeLabels[p], quota = m.quotas[q], allottedCategory = m.allottedCategories[c];
        // Umbrella university / constituent labels stay separate until independently reviewed.
        if (institutionLabel === AMBIGUOUS_CONSTITUENT && programme === 'BDS') { reasons.ambiguous_constituent++; continue; }
        const match = matchStates.find(({map})=>map.label === institutionLabel && map.programme === programme);
        if (!match) { reasons.no_reviewed_crosswalk++; continue; }
        if (match.state !== 'exact') { reasons[match.state]++; continue; }
        // Do not translate Open/EWS/OBC/PwD to a generic category or combine named quotas.
        if (quota !== 'All India' || !['SC','ST'].includes(allottedCategory)) { reasons.exact_identity_scope_unsupported++; continue; }
        reasons.source_scope_candidate++;
        candidates.push({ collegeSlug:match.map.collegeSlug, collegeName:match.map.collegeName, course:match.map.course,
            sourceId:match.map.sourceId, programmeSourceUrl:match.map.programmeSourceUrl, admissionsUrl:match.map.admissionsUrl,
            exam:'NEET UG', year:2026, round:1, status:'historical_source_candidate_only', rankBasis:'overall_reported_rank',
            issuer:'Medical Counselling Committee', sourceIndex:SOURCE_INDEX, sourceUrl:SOURCE_PDF, sourceSha256:PDF_SHA, reviewedOn:m.reviewedOn,
            institutionLabel, programme, quota, allottedCategory, firstRank,lastRank,firstPage,lastPage,allotmentCount });
    }
    const report = { schemaVersion:1, mode:'DRY_RUN_ONLY_NOT_IMPORTABLE', manifestDigest:MANIFEST_DIGEST, sourceAggregateRows:m.rows.length,
        reasons, mappings:matchStates.map(({map,state})=>({collegeSlug:map.collegeSlug,programme:map.programme,state})), candidates };
    // Exact deterministic digest for this review output; not a promotion token or authorisation.
    return {...report,reviewDigest:sha256(JSON.stringify(report))};
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const args = process.argv.slice(2);
    if (args.length !== 4 || args[0] !== '--manifest' || args[2] !== '--relations') {
        console.error('Usage: node scripts/mcc-neetug-cutoff-dry-run.mjs --manifest <pinned-source.json> --relations <reviewed-public-catalogue-snapshot.json>'); process.exitCode=2;
    } else {
        try {
            // Neither private input filenames nor parser snippets belong in diagnostic output.
            let sourceBytes; let snapshotText; let snapshot;
            try { sourceBytes = readFileSync(args[1]); } catch { throw new Error('Unable to read the pinned source manifest'); }
            try { snapshotText = readFileSync(args[3], 'utf8'); } catch { throw new Error('Unable to read the relation snapshot'); }
            try { snapshot = JSON.parse(snapshotText); } catch { throw new Error('Relation snapshot must be valid JSON'); }
            console.log(JSON.stringify(buildMccDryRun(sourceBytes, snapshot),null,2));
        } catch (error) { console.error(error.message); process.exitCode=1; }
    }
}
