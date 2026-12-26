import { describe, expect, it } from 'vitest';
import {
    buildPublicComparisonSpreadsheet, buildPublicComparisonCsv, publicSpreadsheetCsvCell,
    summarizePublicSpreadsheet,
} from '@/lib/public-comparison-spreadsheet';
import type { ComparisonPayload } from '@/services/comparison.service';

const comparison: ComparisonPayload = {
    colleges: [
        { id: 'PRIVATE-DB-ID-1', name: '=FORMULA()', slug: 'first-college', logoUrl: 'private-logo-url', location: 'Delhi', sourceStatus: 'source-recorded' },
        { id: 'PRIVATE-DB-ID-2', name: 'Second, "College"', slug: 'second-college', location: 'Mumbai', sourceStatus: 'source-recorded' },
        { id: 'PRIVATE-DB-ID-3', name: 'Demo college', slug: 'demo-college', location: 'Chennai', sourceStatus: 'demonstration' },
    ],
    shareUrl: 'https://example.invalid/compare?share=PRIVATE-SHARE-ID',
    rows: [
        { group: 'Data coverage', label: 'Source note', values: ['Private freeform source note', 'user@email.example', 'Demonstration data'] },
        { group: 'Data coverage', label: 'Source status', values: ['Untrusted source label', 'Source recorded', 'Demo'] },
        { group: 'Basics', label: 'Location', values: ['Delhi', 'Mumbai', 'Chennai'] },
        { group: 'Basics', label: 'Ownership', values: ['Public', 'Unknown', 'Fake demo ownership'] },
        { group: 'Ranking & rating', label: 'Ranking year', values: [2025, 2024, 2025] },
        { group: 'Ranking & rating', label: 'NIRF category', values: ['Engineering', 'Management', 'Engineering'] },
        { group: 'Ranking & rating', label: 'NIRF overall rank', values: [10, 12, 1], comparisonKeys: ['2025:overall', '2024:overall', '2025:overall'] },
        { group: 'Ranking & rating', label: 'NIRF category rank', values: [3, 4, 1], comparisonKeys: ['2025:engineering', '2025:management', '2025:engineering'] },
        { group: 'Ranking & rating', label: 'Student rating', values: [null, 4.2, 5] },
        { group: 'Ranking & rating', label: 'Reviews recorded', values: [0, 8, 1000] },
        { group: 'Fees', label: 'Recorded fee currency', values: ['INR', 'INR', 'INR'] },
        { group: 'Fees', label: 'Listed annual fee (from)', values: [0, 123456.78, 999999] },
        { group: 'Fees', label: 'Listed annual fee (up to)', values: [null, 250001, 999999] },
        { group: 'Fees', label: 'Hostel fee (from)', values: [null, 50000, 999999] },
        { group: 'Placements', label: 'Median package', values: [654321, 0, 999999] },
        { group: 'Placements', label: 'Placement rate (%)', values: [0, 90.25, 999999] },
        { group: 'Placements', label: 'Placement reporting year', values: [2023, 2024, 2025] },
        { group: 'Campus', label: 'Facilities', values: ['\u200B=FORMULA()', 'N/A', 'Fake demo facility'] },
        { group: 'Private', label: 'Personal next step', values: ['MY PRIVATE WORKSHEET NOTE', 'Another note', null] },
        { group: 'Basics', label: 'Future arbitrary field', values: ['PRIVATE FIELD', null, null] },
    ],
};

function row(snapshot: ReturnType<typeof buildPublicComparisonSpreadsheet>, label: string) {
    return snapshot.metrics.find(metric => metric.label === label)!;
}

describe('allowlisted public comparison spreadsheet', () => {
    it('contains only selected public columns and known metrics, excluding ids, notes, media and share links', () => {
        const snapshot = buildPublicComparisonSpreadsheet(comparison);
        expect(snapshot.colleges.map(c => c.slug)).toEqual(['first-college', 'second-college', 'demo-college']);
        expect(Object.keys(snapshot.colleges[0]).sort()).toEqual(['name', 'slug', 'sourceStatus']);
        const serialized = JSON.stringify(snapshot);
        for (const sensitive of ['PRIVATE-DB-ID', 'PRIVATE-SHARE-ID', 'private-logo-url', 'Private freeform source note', 'user@email.example', 'MY PRIVATE WORKSHEET NOTE', 'PRIVATE FIELD', 'Untrusted source label']) expect(serialized).not.toContain(sensitive);
        expect(snapshot.metrics.some(metric => metric.label === 'Source note')).toBe(false);
    });
    it('preserves exact numeric units and actual zero while never leaking demonstration values', () => {
        const snapshot = buildPublicComparisonSpreadsheet(comparison);
        expect(row(snapshot, 'Listed annual fee (from)')).toMatchObject({ unit: 'INR per year (listed)', values: [0, 123456.78, null] });
        expect(row(snapshot, 'Hostel fee (from)')).toMatchObject({ unit: 'INR (period not stated)', values: [null, 50000, null] });
        expect(row(snapshot, 'Reviews recorded').values).toEqual([0, 8, null]);
        expect(row(snapshot, 'Median package')).toMatchObject({ unit: 'INR (reported package)', values: [654321, 0, null] });
        expect(row(snapshot, 'Placement rate (%)')).toMatchObject({ unit: 'Percent', values: [0, 90.25, null] });
        expect(row(snapshot, 'Student rating').values).toEqual([null, 4.2, null]);
        expect(row(snapshot, 'Ownership').values).toEqual(['Public', null, null]);
        expect(row(snapshot, 'Facilities').values).toEqual(['\u200B=FORMULA()', null, null]);
        expect(row(snapshot, 'Location').values).toEqual(['Delhi', 'Mumbai', 'Chennai']);
        const count = summarizePublicSpreadsheet(snapshot);
        expect(count.fields).toBe(snapshot.metrics.length);
        expect(count.partial).toBe(snapshot.metrics.length - 1);
    });
    it('does not export annual scalar values if currency is absent or foreign',()=>{
        const copy=structuredClone(comparison);
        copy.rows.find(row=>row.label==='Recorded fee currency')!.values=['USD',null,'INR'];
        expect(row(buildPublicComparisonSpreadsheet(copy),'Listed annual fee (from)').values).toEqual([null,null,null]);
        copy.rows=copy.rows.filter(row=>row.label!=='Recorded fee currency');
        expect(row(buildPublicComparisonSpreadsheet(copy),'Listed annual fee (from)').values).toEqual([null,null,null]);
    });
    it('keeps rank scope explicit and does not crown any winner or mix categories/years', () => {
        const snapshot = buildPublicComparisonSpreadsheet(comparison);
        expect(row(snapshot, 'NIRF overall rank').interpretation).toContain('Do not compare');
        expect(row(snapshot, 'NIRF category rank').interpretation).toContain('Do not compare');
        const same = structuredClone(comparison);
        same.rows.find(m => m.label === 'NIRF category rank')!.comparisonKeys = ['2025:engineering', '2025:engineering', null];
        same.rows.find(m => m.label === 'NIRF category rank')!.sourceUrls = ['https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html','https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html',null];
        expect(row(buildPublicComparisonSpreadsheet(same), 'NIRF category rank').interpretation).toContain('one or more colleges are not reported');
        expect(row(buildPublicComparisonSpreadsheet(same), 'NIRF category rank').interpretation).toContain('No winner');
    });
    it('filters invalid/duplicate public slugs and avoids incorrectly aligning remaining values', () => {
        const input = structuredClone(comparison);
        input.colleges[1].slug = '../foreign';
        input.colleges.push({ ...input.colleges[0] });
        const snapshot = buildPublicComparisonSpreadsheet(input);
        expect(snapshot.colleges.map(c => c.slug)).toEqual(['first-college', 'demo-college']);
        expect(row(snapshot, 'Location').values).toEqual(['Delhi', 'Chennai']);
    });
});

describe('portable CSV', () => {
    it('quotes embedded commas, quotes, CRLF; neutralizes ASCII/Unicode formula starts and control-prefixed cells', () => {
        expect(publicSpreadsheetCsvCell('College, "Research"')).toBe('"College, ""Research"""');
        expect(publicSpreadsheetCsvCell('line one\r\nline two')).toBe('"line one\r\nline two"');
        for (const danger of ['=1+1', '+SUM(1,2)', '-1+1', '@SUM(A1)', ' \t=cmd', '\uFEFF=cmd', '\u200B=cmd', '＝cmd', '＋cmd', '\rdata', '\tdata']) {
            expect(publicSpreadsheetCsvCell(danger).startsWith('"\'')).toBe(true);
        }
        expect(publicSpreadsheetCsvCell(0)).toBe('"0"');
        expect(publicSpreadsheetCsvCell(123456.78)).toBe('"123456.78"');
    });
    it('preserves source snapshot distinctions, absolute public links and missing marker without leaking private context', () => {
        const file = buildPublicComparisonCsv(buildPublicComparisonSpreadsheet(comparison), 'https://admissionsathi.example.com', new Date('2026-12-26T00:00:00Z'));
        expect(file).toContain('"\'=FORMULA() [first-college]"');
        expect(file).toContain('"Second, ""College"" [second-college]"');
        expect(file).toContain('"0","123456.78","Not reported"');
        expect(file).toContain('2026-12-26T00:00:00.000Z');
        expect(file).toContain('Browser download of a previously loaded catalogue snapshot');
        expect(file).toContain('https://admissionsathi.example.com/colleges/first-college/fees');
        expect(file).toContain('Demonstration entry — institutional figures hidden');
        expect(file).toContain('Different or unconfirmed ranking year/category scopes');
        for (const excluded of ['PRIVATE-DB-ID', 'PRIVATE-SHARE-ID', 'MY PRIVATE WORKSHEET NOTE', 'user@email.example', 'Private freeform source note', '999999']) expect(file).not.toContain(excluded);
        expect(file.endsWith('\r\n')).toBe(true);
    });
    it('uses only a safe public profile path if supplied origin includes private query or credentials', () => {
        const snapshot = buildPublicComparisonSpreadsheet(comparison);
        const file = buildPublicComparisonCsv(snapshot, 'https://user:password@admissionsathi.example.com/?share=private', new Date());
        expect(file).toContain('"/colleges/first-college"');
        expect(file).not.toContain('password@');
        expect(file).not.toContain('share=private');
        expect(file).toContain('Relative path (open on the verified site)');
    });
});
