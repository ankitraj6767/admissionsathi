import { REQUIRED_CUTOFF_COLUMNS } from '@/schemas/predictor.schema';

export type CutoffRowIssue = { row: number; message: string };
type NumericField = 'round' | 'openingRank' | 'closingRank' | 'closingPercentile' | 'closingScore' | 'seats' | 'annualFee' | 'nirfRank';
export type ValidatedCutoffRow = {
    collegeName: string; branchName: string; category: string; quota: string; round: number;
    stateName?: string; cityName?: string; collegeType?: string; courseName?: string; gender?: string;
} & Partial<Record<Exclude<NumericField, 'round'>, number>>;

const numericRules: Record<NumericField, { min: number; max?: number; integer?: boolean; label: string }> = {
    round: { min: 1, max: 12, integer: true, label: 'Round' },
    openingRank: { min: 0, integer: true, label: 'Opening rank' },
    closingRank: { min: 0, integer: true, label: 'Closing rank' },
    closingPercentile: { min: 0, max: 100, label: 'Closing percentile' },
    closingScore: { min: 0, label: 'Closing score' },
    seats: { min: 0, integer: true, label: 'Seats' },
    annualFee: { min: 0, label: 'Annual fee' },
    nirfRank: { min: 1, integer: true, label: 'NIRF rank' },
};

export function missingCutoffMappings(mapping: Record<string, string>): string[] {
    return REQUIRED_CUTOFF_COLUMNS.filter(key => !Object.hasOwn(mapping, key) || !mapping[key]?.trim());
}

/** Accept ordinary decimal notation and valid Western/Indian thousands
 * separators, never whitespace-as-zero, malformed commas or nonfinite values. */
function decimalNumber(raw: string): number | undefined {
    let normalized = raw.trim();
    if (normalized.includes(',')) {
        if (!/^[+-]?(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d+)?$/.test(normalized)) return undefined;
        normalized = normalized.replaceAll(',', '');
    }
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(normalized)) return undefined;
    const number = Number(normalized);
    return Number.isFinite(number) ? number : undefined;
}

export type CutoffValidation = { rows: ValidatedCutoffRow[]; issues: CutoffRowIssue[]; invalidRows: number };
/** Single source of truth for preview and commit. Linear processing; one
 * rejected input row contributes one to invalidRows regardless of its errors. */
export function validateCutoffRows(rows: Record<string, string>[], mapping: Record<string, string>): CutoffValidation {
    const validated: ValidatedCutoffRow[] = [];
    const issues: CutoffRowIssue[] = [];
    let invalidRows = 0;
    for (let index = 0; index < rows.length; index++) {
        const row = rows[index];
        const rowNumber = index + 2;
        const text = (key: string): string => {
            const column = Object.hasOwn(mapping, key) ? mapping[key] : undefined;
            const value = column && Object.hasOwn(row, column) ? row[column] : undefined;
            return typeof value === 'string' ? value.trim() : '';
        };
        let invalid = false;
        const issue = (message: string) => {
            invalid = true;
            // Bounded diagnostics; still count every rejected row.
            if (issues.length < 200) issues.push({ row: rowNumber, message });
        };
        const collegeName = text('collegeName'), branchName = text('branchName'), category = text('category');
        if (!collegeName) issue('College name is empty');
        else if (collegeName.length > 220) issue('College name exceeds 220 characters');
        if (!branchName) issue('Branch name is empty');
        else if (branchName.length > 200) issue('Branch name exceeds 200 characters');
        if (!category) issue('Category is empty');

        const numbers: Partial<Record<NumericField, number>> = {};
        for (const key of Object.keys(numericRules) as NumericField[]) {
            const raw = text(key);
            if (!raw) continue;
            const rule = numericRules[key];
            const number = decimalNumber(raw);
            if (number === undefined) { issue(rule.label + ' must be a finite number'); continue; }
            if (rule.integer && !Number.isSafeInteger(number)) { issue(rule.label + ' must be a whole number'); continue; }
            if (number < rule.min || (rule.max !== undefined && number > rule.max)) {
                issue(rule.max === undefined ? rule.label + ' must be at least ' + rule.min : rule.label + ' must be between ' + rule.min + ' and ' + rule.max);
                continue;
            }
            numbers[key] = number;
        }
        if (numbers.closingRank === undefined && numbers.closingPercentile === undefined && numbers.closingScore === undefined) issue('No closing metric');
        if (invalid) { invalidRows++; continue; }

        validated.push({
            collegeName, branchName, category, quota: text('quota') || 'All India', ...numbers,
            round: numbers.round ?? 1,
            stateName: text('stateName') || undefined, cityName: text('cityName') || undefined,
            collegeType: text('collegeType') || undefined, courseName: text('courseName') || undefined,
            gender: text('gender') || undefined,
        });
    }
    return { rows: validated, issues, invalidRows };
}
