/** Offline supplemental evidence integrity check. No DB/network. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { validatePlacementEvidence } from './validate-nirf-placement-evidence.mjs';
const read = file => JSON.parse(readFileSync(new URL('../data/verified/' + file, import.meta.url), 'utf8'));
const identityCohorts = ['nirf-2025-cohort.json','nirf-2025-cohort-2.json','nirf-2025-cohort-3.json','nirf-2025-cohort-4.json'];
export function validateSupplementalPlacementEvidence(supplemental, original, catalog) {
    const result = validatePlacementEvidence(supplemental, catalog);
    const previous = new Set(original.institutions.map(i => i.sourceId));
    const previousIdentities = new Set(original.institutions.map(i => [i.institutionName,i.city,i.state,i.officialWebsite].join('|')));
    for (const i of supplemental.institutions) {
        assert(!previous.has(i.sourceId) && !previousIdentities.has([i.institutionName,i.city,i.state,i.officialWebsite].join('|')), 'duplicate primary placement evidence identity');
    }
    return result;
}
export function loadSupplementalPlacementInputs() {
    const supplemental = read('nirf-2025-placement-evidence-cohort2.json');
    const original = read('nirf-2025-placement-evidence.json');
    const catalog = { institutions: identityCohorts.flatMap(file => read(file).institutions) };
    return { supplemental, original, catalog };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    const { supplemental, original, catalog } = loadSupplementalPlacementInputs();
    console.log(JSON.stringify(validateSupplementalPlacementEvidence(supplemental, original, catalog)));
}
