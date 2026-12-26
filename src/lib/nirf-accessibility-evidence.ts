import 'server-only';
import data from '../../data/verified/nirf-2025-accessibility-evidence-1.json';
import additional from '../../data/verified/nirf-2025-accessibility-evidence-2.json';
import {getNirfStudentStrengthEvidence} from './nirf-student-strength-evidence';

export type NirfAccessibilityEvidence = typeof data.institutions[number] | typeof additional.institutions[number];
const reviewedRows: NirfAccessibilityEvidence[] = [...data.institutions, ...additional.institutions];
export const nirfAccessibilityReviewedOn=data.retrievedOn;

/** Match the already validated published NIRF identity, then the exact same source. */
export function getNirfAccessibilityEvidence(college:Parameters<typeof getNirfStudentStrengthEvidence>[0]):NirfAccessibilityEvidence|null{
    const linked=getNirfStudentStrengthEvidence(college);
    if(!linked)return null;
    const rows=reviewedRows.filter(row=>row.sourceId===linked.sourceId&&row.institutionName===linked.institutionName&&row.city===linked.city&&row.state===linked.state&&row.officialWebsite===linked.officialWebsite&&row.sourceUrl===linked.sourceUrl&&row.rankingSource===linked.rankingSource&&row.submissionEdition===linked.submissionEdition&&row.sourceCategory===linked.sourceCategory);
    return rows.length===1?rows[0]:null;
}
