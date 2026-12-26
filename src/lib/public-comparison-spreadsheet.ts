import { publicArtifactOrigin } from '@/lib/public-artifact-origin';
import { safeComparisonRankSource } from '@/lib/comparison-rank-evidence';
import type { ComparisonPayload } from '@/services/comparison.service';
import { comparisonValueMissing, reportedYear, type ComparisonSourceStatus, type ComparisonValue } from '@/lib/college-comparison';

type ValueKind = 'text' | 'number' | 'count' | 'year' | 'rank' | 'rating' | 'percent' | 'currency';
interface MetricSpec {
    group: string;
    label: string;
    unit: string;
    kind: ValueKind;
    interpretation: string;
}
const BASICS = 'Recorded profile information; verify the exact institution, campus and applicable recognition.';
const FEES = 'Only explicit INR catalogue amounts are shown; no currency conversion. Listed figures are not an exact programme cost. Verify the fee schedule, period and mandatory charges.';
const PLACEMENTS = 'Reported cohort, period and year may differ; this is not a personal salary or placement forecast.';
const ACADEMICS = 'Recorded catalogue information; verify the exact programme and intake cycle.';
const CAMPUS = 'Recorded facility information; confirm campus, eligibility, availability and charges.';

// Exact public matrix allowlist. Unknown/future rows, freeform source notes,
// private candidate notes, internal identifiers and share tokens are not copied.
const SPECS: readonly MetricSpec[] = [
    { group: 'Basics', label: 'Location', unit: 'Text', kind: 'text', interpretation: BASICS },
    { group: 'Basics', label: 'Ownership', unit: 'Text', kind: 'text', interpretation: BASICS },
    { group: 'Basics', label: 'Established', unit: 'Year', kind: 'year', interpretation: BASICS },
    { group: 'Basics', label: 'Affiliation', unit: 'Text', kind: 'text', interpretation: BASICS },
    { group: 'Basics', label: 'Approvals', unit: 'Recorded labels', kind: 'text', interpretation: BASICS },
    { group: 'Basics', label: 'Accreditation', unit: 'Recorded labels', kind: 'text', interpretation: BASICS },
    { group: 'Ranking & rating', label: 'NIRF overall rank', unit: 'Rank position', kind: 'rank', interpretation: '' },
    { group: 'Ranking & rating', label: 'NIRF category rank', unit: 'Rank position', kind: 'rank', interpretation: '' },
    { group: 'Ranking & rating', label: 'NIRF category', unit: 'Recorded category', kind: 'text', interpretation: 'Different ranking categories are not interchangeable.' },
    { group: 'Ranking & rating', label: 'Ranking year', unit: 'Reported edition year', kind: 'year', interpretation: 'An edition year is not a freshness guarantee.' },
    { group: 'Ranking & rating', label: 'Student rating', unit: 'Reported rating out of 5', kind: 'rating', interpretation: 'Published moderated review rating; enrollment and student status are not independently verified. Not a ranking or verified outcome.' },
    { group: 'Ranking & rating', label: 'Reviews recorded', unit: 'Count', kind: 'count', interpretation: 'Published approved non-demonstration review count, not a quality or verification score. A healthy zero is no published submissions.' },
    { group: 'Fees', label: 'Listed annual fee (from)', unit: 'INR per year (listed)', kind: 'number', interpretation: FEES },
    { group: 'Fees', label: 'Listed annual fee (up to)', unit: 'INR per year (listed)', kind: 'number', interpretation: FEES },
    { group: 'Fees', label: 'Recorded fee currency', unit: 'ISO currency code', kind: 'currency', interpretation: 'No INR amount is inferred for missing or foreign currency.' },
    { group: 'Fees', label: 'Hostel fee (from)', unit: 'INR (period not stated)', kind: 'number', interpretation: FEES },
    { group: 'Placements', label: 'Highest package', unit: 'INR (reported package)', kind: 'number', interpretation: PLACEMENTS },
    { group: 'Placements', label: 'Average package', unit: 'INR (reported package)', kind: 'number', interpretation: PLACEMENTS },
    { group: 'Placements', label: 'Median package', unit: 'INR (reported package)', kind: 'number', interpretation: PLACEMENTS },
    { group: 'Placements', label: 'Placement rate (%)', unit: 'Percent', kind: 'percent', interpretation: PLACEMENTS },
    { group: 'Placements', label: 'Placement reporting year', unit: 'Reported year', kind: 'year', interpretation: PLACEMENTS },
    { group: 'Placements', label: 'Top recruiters', unit: 'Reported names', kind: 'text', interpretation: PLACEMENTS },
    { group: 'Academics', label: 'Programmes listed', unit: 'Catalogue count', kind: 'count', interpretation: 'Number of active catalogue programme relations, not necessarily every programme offered.' },
    { group: 'Academics', label: 'Faculty–student ratio', unit: 'Recorded ratio', kind: 'text', interpretation: ACADEMICS },
    { group: 'Academics', label: 'Total students', unit: 'Reported count', kind: 'count', interpretation: ACADEMICS },
    { group: 'Campus', label: 'Campus size (acres)', unit: 'Acres', kind: 'number', interpretation: CAMPUS },
    { group: 'Campus', label: 'Hostel', unit: 'Recorded status', kind: 'text', interpretation: CAMPUS },
    { group: 'Campus', label: 'Facilities', unit: 'Recorded labels', kind: 'text', interpretation: CAMPUS },
];

export interface PublicComparisonColumn {
    name: string;
    slug: string;
    sourceStatus: ComparisonSourceStatus;
}
export interface PublicComparisonMetric {
    group: string;
    label: string;
    unit: string;
    interpretation: string;
    values: (number | string | null)[];
    sourceUrls?: (string | null)[];
}
export interface PublicComparisonSpreadsheet {
    colleges: PublicComparisonColumn[];
    metrics: PublicComparisonMetric[];
    contexts?: {label:string;values:(string|null)[]}[];
    availability?: ComparisonPayload['availability'];
}

const SLUG = /^[a-z0-9][a-z0-9-]{0,139}$/;
const UNKNOWN_TEXT = /^(?:not reported|unknown|not available|not recorded|not verified|not confirmed|unverified|n\/?a|—|–|-)$/i;

function publicMetricValue(value: ComparisonValue, kind: ValueKind): ComparisonValue {
    if (comparisonValueMissing(value)) return null;
    if (kind === 'currency') return typeof value==='string'&&/^[A-Z]{3}$/.test(value)?value:null;
    if (kind === 'text') {
        return typeof value === 'string' && !UNKNOWN_TEXT.test(value.trim()) ? value.trim() : null;
    }
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
    if (kind === 'year') return reportedYear(value);
    if (kind === 'rank') return Number.isInteger(value) && value > 0 ? value : null;
    if (kind === 'count') return Number.isInteger(value) ? value : null;
    if (kind === 'rating') return value > 0 && value <= 5 ? value : null;
    if (kind === 'percent') return value <= 100 ? value : null;
    return value;
}

function rankInterpretation(values: ComparisonValue[], scopes: (string | null | undefined)[], sources: (string | null)[], columns: PublicComparisonColumn[]): string {
    const reported = values.flatMap((value, index) => typeof value === 'number' ? [index] : []);
    if (reported.length < 2) return 'Fewer than two suitable rank positions recorded. Missing ranks are not a negative result.';
    const first = scopes[reported[0]];
    if (!first || !/^\d{4}:.+$/u.test(first) || reported.some(index => !sources[index] || scopes[index] !== first)) {
        return 'Different or unconfirmed ranking year/category scopes. Do not compare these ranks as equivalent.';
    }
    return reported.length < columns.length
        ? 'Reported ranks share a recorded year/category scope; one or more colleges are not reported. No winner or recommendation is inferred.'
        : 'Reported ranks share a recorded year/category scope. Verify the issuer; no winner or recommendation is inferred.';
}

/** Server-safe projection of the already loaded public comparison. The client
 * download never receives private/local worksheet data, raw database IDs,
 * a saved share object, logo URL, or freeform source-note text. */
export function buildPublicComparisonSpreadsheet(comparison: ComparisonPayload): PublicComparisonSpreadsheet {
    const indexes: number[] = [];
    const colleges: PublicComparisonColumn[] = [];
    for (const [index, college] of comparison.colleges.entries()) {
        if (colleges.length >= 4) break;
        if (!SLUG.test(college.slug) || colleges.some(row => row.slug === college.slug)) continue;
        indexes.push(index);
        colleges.push({
            name: typeof college.name === 'string' && college.name.trim() ? college.name.trim() : college.slug,
            slug: college.slug,
            sourceStatus: college.sourceStatus === 'demonstration' || college.sourceStatus === 'source-recorded' ? college.sourceStatus : 'unverified',
        });
    }
    const metrics: PublicComparisonMetric[] = [];
    const currencyRow=comparison.rows.find(row=>row.group==='Fees'&&row.label==='Recorded fee currency');
    for (const spec of SPECS) {
        const candidates = comparison.rows.filter(row => row.group === spec.group && row.label === spec.label);
        if (candidates.length !== 1) continue;
        const original = candidates[0];
        const values = indexes.map((sourceIndex, columnIndex) =>
            colleges[columnIndex].sourceStatus === 'demonstration' && spec.label !== 'Location'
                || spec.label.startsWith('Listed annual fee') && currencyRow?.values[sourceIndex]!=='INR'
                ? null : publicMetricValue(original.values[sourceIndex], spec.kind));
        const scopes=indexes.map(index=>original.comparisonKeys?.[index]);
        const sourceUrls=spec.kind==='rank'?indexes.map((index,column)=>typeof values[column]==='number'
            ? safeComparisonRankSource(original.sourceUrls?.[index],scopes[column]):null):[];
        metrics.push({
            group: spec.group, label: spec.label, unit: spec.unit, values,
            ...(sourceUrls.some(Boolean)?{sourceUrls}:{}),
            interpretation: spec.kind === 'rank'
                ? rankInterpretation(values, scopes, sourceUrls, colleges)
                : spec.interpretation,
        });
    }
    const contextSpecs=[
        {label:'Fee scalar context',allowed:['Currency not recorded; amounts withheld','Non-INR amount withheld from INR comparison','Conflicting recorded fee bounds; see fee schedules','Listed annual catalogue amounts; confirm programme fee schedule']},
        {label:'Placement evidence scope',allowed:['Catalogue placement fields; cohort not stated','Historical NIRF cohort evidence in placements tab']},
    ];
    const contexts=contextSpecs.flatMap(spec=>{
        const candidates=comparison.rows.filter(row=>row.group==='Data coverage'&&row.label===spec.label);
        if(candidates.length!==1)return [];
        return [{label:spec.label,values:indexes.map((idx,column)=>{
            const value=candidates[0].values[idx];
            return colleges[column].sourceStatus!=='demonstration'&&typeof value==='string'&&spec.allowed.includes(value)?value:null;
        })}];
    });
    return { colleges, metrics, contexts, availability:comparison.availability };
}

/** RFC-style quoted CSV, with formula neutralisation (including leading
 * whitespace, control/format characters, BOM and full-width operators). */
export function publicSpreadsheetCsvCell(value: string | number): string {
    let cell = String(value);
    if (typeof value === 'string') {
        const normalizedStart = cell.normalize('NFKC').replace(/^[\s\p{Cc}\p{Cf}]+/u, '');
        if (/^[=+\-@]/u.test(normalizedStart) || /^[\t\r\n]/u.test(cell)) cell = "'" + cell;
        // Remove non-text C0 controls while retaining quoted tab/newline data.
        cell = cell.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ');
    }
    return '"' + cell.replace(/"/g, '""') + '"';
}

export function publicComparisonProfileLink(origin: string | null, slug: string, section = ''): string {
    if (typeof slug !== 'string' || !SLUG.test(slug) || !['', 'courses', 'fees', 'placements', 'reviews'].includes(section)) return 'Not reported';
    const path = `/colleges/${slug}${section ? '/' + section : ''}`;
    const safeOrigin = publicArtifactOrigin(origin);
    return safeOrigin ? safeOrigin + path : path;
}
const sourceLabel: Record<ComparisonSourceStatus, string> = {
    'source-recorded': 'Source recorded in catalogue (not independent verification)',
    'unverified': 'Source not confirmed',
    'demonstration': 'Demonstration entry — institutional figures hidden',
};

export function summarizePublicSpreadsheet(snapshot: PublicComparisonSpreadsheet) {
    const partial = snapshot.metrics.filter(metric => metric.values.some(value => value === null)).length;
    return { fields: snapshot.metrics.length, partial };
}

export function buildPublicComparisonCsv(snapshot: PublicComparisonSpreadsheet, origin: string | null, exportedAt: Date): string {
    const { colleges, metrics } = snapshot;
    const linkOrigin = publicArtifactOrigin(origin);
    const linkUnit = linkOrigin ? 'URL' : 'Relative path (open on the verified site)';
    const stamp = Number.isFinite(exportedAt.getTime()) ? exportedAt.toISOString() : 'Export time not available';
    const rows: (string | number)[][] = [
        ['Topic', 'Metric', 'Unit / scope', 'Interpretation / research caution', ...colleges.map(c => `${c.name} [${c.slug}]`)],
        ['Snapshot', 'Exported at (UTC)', 'Timestamp', 'Browser download of a previously loaded catalogue snapshot, not a source retrieval or verification date.', ...colleges.map(() => stamp)],
        ['Source context', 'Public college profile', linkUnit, 'Check the current public profile and issuer evidence. No private notes, IDs or share records are included.', ...colleges.map(c => publicComparisonProfileLink(linkOrigin, c.slug))],
        ['Source context', 'Public programme listing', linkUnit, 'Confirm the exact course, campus and intake.', ...colleges.map(c => publicComparisonProfileLink(linkOrigin, c.slug, 'courses'))],
        ['Source context', 'Public fees listing', linkUnit, 'Confirm the official programme fee and what is included.', ...colleges.map(c => publicComparisonProfileLink(linkOrigin, c.slug, 'fees'))],
        ['Source context', 'Public placements listing', linkUnit, 'Inspect the original placement cohort and year evidence.', ...colleges.map(c => publicComparisonProfileLink(linkOrigin, c.slug, 'placements'))],
        ['Snapshot', 'Read health', 'Status', 'Unavailable reads are not missing facts or zero; check the current profile.', ...colleges.map(() => snapshot.availability === 'partial' ? 'Partial catalogue read' : 'Loaded catalogue snapshot')],
        ['Source context', 'Catalogue source status', 'Recorded status', 'Source labels describe the catalogue, not independent verification. Free-form source notes are excluded; open the live profile for context.', ...colleges.map(c => sourceLabel[c.sourceStatus])],
        ['Data coverage', 'Reported supported fields', `Count out of ${metrics.length}`, 'Coverage describes recorded values, not institution quality, likelihood of admission or source reliability.', ...colleges.map((_c, index) => metrics.filter(m => m.values[index] !== null).length)],
        ...(snapshot.contexts??[]).map(context=>['Source context',context.label,'Recorded scope','No institutional or admission quality score is inferred.',...context.values.map(value=>value??'Not reported')]),
        ...metrics.flatMap(metric => [
            [metric.group, metric.label, metric.unit, metric.interpretation, ...colleges.map((_college, index) => metric.values[index] ?? 'Not reported')],
            ...(metric.sourceUrls?.some(Boolean)?[[metric.group,metric.label+' · NIRF source','Official edition table URL','Exact recorded rank evidence, not independent verification.',...metric.sourceUrls.map(url=>url??'Not reported')]]:[]),
        ]),
    ];
    return rows.map(row => row.map(publicSpreadsheetCsvCell).join(',')).join('\r\n') + '\r\n';
}

export function downloadPublicComparisonSpreadsheet(snapshot: PublicComparisonSpreadsheet): void {
    if (!snapshot.colleges.length) return;
    const contents = buildPublicComparisonCsv(snapshot, window.location.origin, new Date());
    const blob = new Blob(['\ufeff', contents], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    try {
        a.href = url;
        a.download = 'admission-sathi-public-comparison.csv';
        document.body.append(a);
        a.click();
    } finally {
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
}
