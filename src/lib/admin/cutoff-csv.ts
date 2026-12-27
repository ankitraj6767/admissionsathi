/** Client-side CSV shape validation. A structurally ambiguous file must not
 * become ordinary row objects: once duplicate headers or extra columns are
 * lost, the server's source-value validation cannot recover the original. */
export class CutoffCsvError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'CutoffCsvError';
    }
}

const MAX_DATA_ROWS = 20_000; // existing cutoffImportSchema limit

export function parseCutoffCsv(text: string): { headers: string[]; rows: Record<string, string>[] } {
    const input = text.startsWith('\uFEFF') ? text.slice(1) : text;
    let headers: string[] | null = null;
    const rows: Record<string, string>[] = [];
    let cells: string[] = [];
    let cell = '';
    let state: 'unquoted' | 'quoted' | 'afterQuote' = 'unquoted';
    let record = 1;
    let hasSyntax = false;

    const shapeError = (detail: string): never => {
        throw new CutoffCsvError(`CSV record ${record}: ${detail}`);
    };
    const finishCell = () => {
        cells.push(cell.trim());
        cell = '';
        state = 'unquoted';
    };
    const finishRecord = () => {
        // Preserve explicit empty CSV records such as ",,," for ordinary
        // row validation, but ignore blank physical lines outside quotes.
        if (!hasSyntax && !cells.length && !cell.trim()) {
            cell = '';
            state = 'unquoted';
            record++;
            return;
        }
        finishCell();
        if (!headers) {
            if (cells.some(value => !value)) shapeError('Column headers must not be empty.');
            if (new Set(cells).size !== cells.length) shapeError('Duplicate column headers are not allowed.');
            headers = cells;
        } else {
            if (cells.length !== headers.length) shapeError(`Expected ${headers.length} columns but found ${cells.length}.`);
            if (rows.length >= MAX_DATA_ROWS) throw new CutoffCsvError('Split files larger than 20,000 data rows.');
            rows.push(Object.fromEntries(headers.map((header, index) => [header, cells[index]!])));
        }
        cells = [];
        hasSyntax = false;
        record++;
    };

    for (let i = 0; i < input.length; i++) {
        const char = input[i]!;
        if (state === 'quoted') {
            if (char === '"') {
                if (input[i + 1] === '"') { cell += '"'; i++; }
                else state = 'afterQuote';
            } else cell += char; // Preserve internal commas and LF/CRLF literally.
            continue;
        }
        if (char === ',') {
            hasSyntax = true;
            finishCell();
            continue;
        }
        if (char === '\n' || char === '\r') {
            if (char === '\r' && input[i + 1] === '\n') i++;
            finishRecord();
            continue;
        }
        if (state === 'afterQuote') {
            if (char === ' ' || char === '\t') continue;
            shapeError('Unexpected characters after a closing quote.');
        }
        if (char === '"') {
            if (cell.trim()) shapeError('Quotes in an unquoted value must be escaped inside a quoted field.');
            hasSyntax = true;
            cell = '';
            state = 'quoted';
        } else cell += char;
    }
    if (state === 'quoted') shapeError('An opening quote has no closing quote.');
    finishRecord();
    if (!headers || !rows.length) throw new CutoffCsvError('A header and at least one data row are required.');
    return { headers, rows };
}

/** Keep exact distinct source headings available to the administrator. An
 * ambiguous normalized-name match must be mapped explicitly, not guessed. */
export function autoMapCutoffColumns(headers: readonly string[], columns: readonly string[]): Record<string, string> {
    const normalized = (value: string) => value.toLowerCase().replace(/[^a-z]/g, '');
    const mapping: Record<string, string> = {};
    for (const column of columns) {
        const matches = headers.filter(header => normalized(header) === normalized(column));
        if (matches.length === 1) mapping[column] = matches[0]!;
    }
    return mapping;
}
