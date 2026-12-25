/** Bounded, literal and Indian education-aware query matching. No record is fabricated. */
export type CatalogKind = 'college' | 'course';
const MAX_TERMS = 5;
const MAX_TOKENS = 10;
const WORD_SEPARATOR = "[\\s.,'’&/()-]+";

const collegeAliases: readonly (readonly string[])[] = [
    ['iit', 'indian institute of technology'],
    ['iim', 'indian institute of management'],
    ['nit', 'national institute of technology'],
    ['aiims', 'all india institute of medical sciences'],
    ['iisc', 'indian institute of science'],
    ['bits', 'birla institute of technology and science', 'birla institute of technology science'],
    ['du', 'university of delhi', 'delhi university'],
    ['bhu', 'banaras hindu university'],
    ['jnu', 'jawaharlal nehru university'],
    ['jmi', 'jamia millia islamia'],
    ['mahe', 'manipal academy of higher education'],
    ['nlsiu', 'national law school of india university'],
    ['nlu', 'national law university'],
    ['nujs', 'national university of juridical sciences'],
    ['nalsar', 'nalsar university of law'],
    ['gnlu', 'gujarat national law university'],
    ['spa', 'school of planning and architecture'],
    ['cept', 'centre for environmental planning and technology'],
    ['pgimer', 'post graduate institute of medical education and research'],
    ['jipmer', 'jawaharlal institute of post graduate medical education and research', 'jawaharlal institute of post graduate medical education research'],
    ['cmc', 'christian medical college'],
    ['maids', 'maulana azad institute of dental sciences'],
    ['kgmu', 'king george medical university', 'king george s medical university'],
    ['ndri', 'national dairy research institute'],
    ['pau', 'punjab agricultural university'],
    ['tnau', 'tamil nadu agricultural university'],
    ['iari', 'indian agricultural research institute'],
    ['niper', 'national institute of pharmaceutical education and research'],
    ['bengaluru', 'bangalore'],
    ['mumbai', 'bombay'],
    ['chennai', 'madras'],
    ['kolkata', 'calcutta'],
    ['kozhikode', 'calicut'],
    ['puducherry', 'pondicherry'],
    ['mangaluru', 'mangalore'],
];
const courseAliases: readonly (readonly string[])[] = [
    ['btech', 'b tech', 'bachelor of technology'],
    ['mtech', 'm tech', 'master of technology'],
    ['barch', 'b arch', 'bachelor of architecture'],
    ['bplan', 'b plan', 'bachelor of planning'],
    ['bpharm', 'b pharm', 'b pharma', 'bpharma', 'bachelor of pharmacy'],
    ['mpharm', 'm pharm', 'm pharma', 'mpharma', 'master of pharmacy'],
    ['mbbs', 'bachelor of medicine bachelor of surgery'],
    ['bds', 'bachelor of dental surgery'],
    ['mds', 'master of dental surgery'],
    ['mba', 'master of business administration'],
    ['bba', 'bachelor of business administration'],
    ['bca', 'bachelor of computer applications'],
    ['mca', 'master of computer applications'],
    ['bsc', 'b sc', 'bachelor of science'],
    ['msc', 'm sc', 'master of science'],
    ['ba llb', 'ballb', 'ba ll b', 'bachelor of arts bachelor of laws'],
    ['llb', 'll b', 'bachelor of laws'],
    ['llm', 'll m', 'master of laws'],
    ['cse', 'computer science and engineering', 'computer science engineering'],
    ['ece', 'electronics and communication engineering', 'electronics communication engineering'],
    ['eee', 'electrical and electronics engineering', 'electrical electronics engineering'],
];
function escaped(s: string): string {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
export function normalizeCatalogTerm(value: string): string {
    return value.normalize('NFKC').toLowerCase().slice(0, 80).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}
function phrasePattern(value: string): string {
    return value.split(' ').map(escaped).join(WORD_SEPARATOR);
}
/** Preserve explicit admin alternatives; bound input and expansion before querying Mongo. */
export function boundedSearchTerms(terms: readonly string[]): string[] {
    const seen = new Map<string, string>();
    for (const term of terms) {
        const raw = term.trim().slice(0, 80);
        const normalized = normalizeCatalogTerm(raw);
        if (normalized.length >= 2 && !seen.has(normalized)) seen.set(normalized, raw);
        if (seen.size >= MAX_TERMS) break;
    }
    return [...seen.values()];
}
export function catalogPatterns(term: string, kind: CatalogKind): RegExp[] {
    const normalized = normalizeCatalogTerm(term);
    if (normalized.length < 2) return [];
    const aliases = kind === 'college' ? collegeAliases : courseAliases;
    const tokens = normalized.split(' ');
    if (tokens.length > MAX_TOKENS) return [];
    const result: RegExp[] = [];
    for (let i = 0; i < tokens.length;) {
        let best: readonly string[] | undefined;
        let consumed = 0;
        for (const group of aliases) {
            for (const phrase of group) {
                const length = phrase.split(' ').length;
                if (length > consumed && tokens.slice(i, i + length).join(' ') === phrase) {
                    best = group;
                    consumed = length;
                }
            }
        }
        if (best) {
            result.push(new RegExp('\\b(?:' + best.map(phrasePattern).join('|') + ')\\b', 'i'));
            i += consumed;
        } else {
            const token = tokens[i]!;
            // Do not let a one-letter token match every word; unfinished longer words can prefix-match.
            result.push(new RegExp('\\b' + escaped(token) + (token.length < 3 ? '\\b' : ''), 'i'));
            i++;
        }
    }
    return result;
}
const FIELDS = {
    college: ['name', 'shortName', 'aliases', 'cityName', 'stateName', 'slug'],
    course: ['name', 'shortName', 'categoryName', 'slug'],
} as const;
type Filter = { $or: { $and: { $or: Record<string, RegExp>[] }[] }[] };
/** Every concept in one phrase must occur somewhere on the same document; alternatives are OR-ed. */
export function catalogQuery(terms: readonly string[], kind: CatalogKind): Filter {
    const variants = boundedSearchTerms(terms).map((t) => catalogPatterns(t, kind)).filter((p) => p.length);
    return { $or: variants.length
        ? variants.map((patterns) => ({ $and: patterns.map((rx) => ({ $or: FIELDS[kind].map((f) => ({ [f]: rx })) })) }))
        : [{ $and: [{ $or: [{ name: /(?!)/ }] }] }] };
}
type Candidate = { name: string; shortName?: string; slug?: string; aliases?: readonly string[]; categoryName?: string; cityName?: string; stateName?: string };
function values(row: Candidate, kind: CatalogKind): string[] {
    return FIELDS[kind].flatMap((field) => {
        const value = row[field];
        return typeof value === 'string' ? [value] : value ?? [];
    });
}
export function matchesCatalogTerm(row: Candidate, term: string, kind: CatalogKind): boolean {
    const patterns = catalogPatterns(term, kind);
    return patterns.length > 0 && patterns.every((rx) => values(row, kind).some((value) => rx.test(value)));
}
/** Exact/prefix name before descriptive/location matches. No unsupported ratings or pay-to-rank. */
export function rankCatalogCandidates<T extends Candidate>(rows: readonly T[], terms: readonly string[], kind: CatalogKind, limit: number): T[] {
    const prepared = boundedSearchTerms(terms).map((term, index) => ({
        query: normalizeCatalogTerm(term), patterns: catalogPatterns(term, kind), index,
    })).filter((term) => term.patterns.length > 0);
    const score = (row: T): number => {
        const fields = values(row, kind);
        const nameFields = [row.name, row.shortName ?? '', ...(row.aliases ?? [])];
        const names = nameFields.map(normalizeCatalogTerm);
        let best = -1;
        for (const { query, patterns, index } of prepared) {
            if (!patterns.every((rx) => fields.some((value) => rx.test(value)))) continue;
            const exact = names.includes(query);
            const prefix = names.some((name) => name.startsWith(query));
            const allName = patterns.every((rx) => nameFields.some((name) => rx.test(name)));
            best = Math.max(best, (exact ? 400 : prefix ? 300 : allName ? 200 : 100) - index);
        }
        return best;
    };
    return rows.map((row) => ({ row, score: score(row) }))
        .filter((entry) => entry.score >= 0)
        .sort((a, b) => b.score - a.score || a.row.name.localeCompare(b.row.name) || (a.row.slug ?? '').localeCompare(b.row.slug ?? ''))
        .slice(0, Math.max(1, Math.min(20, limit))).map(({ row }) => row);
}
