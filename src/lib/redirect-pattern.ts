import { safeInternalPath } from '@/lib/url';

export const MAX_REDIRECT_PATTERN_LENGTH = 512;
export const MAX_REDIRECT_PATH_LENGTH = 2048;
const MAX_CAPTURES = 8;
const MAX_COUNT = 256;
const CONTROLS = /[\u0000-\u001f\u007f-\u009f\\]/;

/** Reject path controls/overlong input before any regex or DB lookup. */
export function boundedRedirectPath(value: unknown): value is string {
    return typeof value === 'string' && value.length <= MAX_REDIRECT_PATH_LENGTH && !CONTROLS.test(value);
}

function splitSegments(body: string): string[] | null {
    const segments: string[] = [];
    let segment = '', inClass = false;
    for (let i = 0; i < body.length; i++) {
        const ch = body[i];
        if (ch === '\\') {
            const next = body[++i];
            if (next === undefined) return null;
            if (next === '/' && !inClass) { segments.push(segment); segment = ''; }
            else segment += ch + next;
        } else if (ch === '[') { if (inClass) return null; inClass = true; segment += ch; }
        else if (ch === ']') { if (!inClass) return null; inClass = false; segment += ch; }
        else if (ch === '/' && !inClass) { segments.push(segment); segment = ''; }
        else segment += ch;
    }
    if (inClass) return null;
    segments.push(segment);
    return segments;
}

const group = (ch: string): number => /[0-9]/.test(ch) ? 1 : /[a-z]/.test(ch) ? 2 : /[A-Z]/.test(ch) ? 3 : 0;
const literalChar = (ch: string): boolean => /^[a-zA-Z0-9_~%:@!,-]$/.test(ch);
const classChar = (ch: string): boolean => /^[a-zA-Z0-9_.%~:@!,-]$/.test(ch);

/**
 * Positive classes can use ASCII URL characters, limited escapes and
 * same-category ASCII ranges. No range can silently include a separator.
 * The only negative class allowed is exactly [^/] (or [^\/]).
 */
function safeClass(content: string): boolean {
    if (content === '^/' || content === '^\\/') return true;
    if (!content || content.startsWith('^')) return false;
    type Token = { value: string; escaped: boolean };
    const tokens: Token[] = [];
    for (let i = 0; i < content.length; i++) {
        const ch = content[i];
        if (ch === '\\') {
            const next = content[++i];
            if (!next || !'dw.-'.includes(next)) return false;
            tokens.push({ value: next, escaped: true });
        } else {
            if (!classChar(ch)) return false;
            tokens.push({ value: ch, escaped: false });
        }
    }
    for (let i = 0; i < tokens.length; i++) {
        const first = tokens[i], hyphen = tokens[i + 1], last = tokens[i + 2];
        if (hyphen?.value === '-' && !hyphen.escaped && last) {
            const kind = group(first.value);
            if (first.escaped || last.escaped || !kind || group(last.value) !== kind || first.value > last.value) return false;
            i += 2;
        } else if (first.value === '-' && !first.escaped && i !== 0 && i !== tokens.length - 1) return false;
    }
    return true;
}

function atomAt(segment: string, offset: number): { next: number; crossesSlash: boolean } | null {
    if (segment[offset] === '.') return { next: offset + 1, crossesSlash: true };
    if (segment[offset] === '\\' && ['d', 'w'].includes(segment[offset + 1] ?? '')) return { next: offset + 2, crossesSlash: false };
    if (segment[offset] !== '[') return null;
    let end = offset + 1;
    for (; end < segment.length; end++) {
        if (segment[end] === '\\') end++;
        else if (segment[end] === ']') break;
    }
    if (end >= segment.length || !safeClass(segment.slice(offset + 1, end))) return null;
    return { next: end + 1, crossesSlash: false };
}

function quantifierAt(segment: string, offset: number): number | null {
    const ch = segment[offset];
    if (ch === '*' || ch === '+' || ch === '?') return offset + 1;
    if (ch !== '{') return offset;
    const end = segment.indexOf('}', offset + 1);
    if (end < 0) return null;
    const parts = segment.slice(offset + 1, end).split(',');
    if (parts.length > 2 || !/^\d{1,3}$/.test(parts[0]) || (parts.length === 2 && parts[1] !== '' && !/^\d{1,3}$/.test(parts[1]))) return null;
    const minimum = Number(parts[0]);
    const maximum = parts.length === 1 ? minimum : parts[1] === '' ? MAX_COUNT : Number(parts[1]);
    return minimum <= MAX_COUNT && maximum <= MAX_COUNT && maximum >= minimum ? end + 1 : null;
}

/**
 * Each slash-delimited segment consists of literal URL characters (regex
 * punctuation must be escaped) and at most one single atom with an optional
 * quantifier, optionally captured. It cannot cross a slash except for a
 * wildcard in the final segment. No group repetition, lookaround,
 * alternation, backref, second atom or lazy quantifier is parsed.
 */
function segmentCaptures(segment: string, final: boolean): number | null {
    let variable = false, captures = 0;
    for (let i = 0; i < segment.length;) {
        const ch = segment[i];
        if (literalChar(ch)) { i++; continue; }
        if (ch === '\\' && '.*+?^$()[]{}|'.includes(segment[i + 1] ?? '\0')) { i += 2; continue; }
        const captured = ch === '(';
        if (variable) return null;
        const atom = atomAt(segment, captured ? i + 1 : i);
        if (!atom || (atom.crossesSlash && !final)) return null;
        const next = quantifierAt(segment, atom.next);
        if (next === null) return null;
        i = next;
        if (captured) {
            if (segment[i++] !== ')') return null;
            captures++;
        }
        variable = true;
    }
    return captures;
}

/**
 * A conservative allow-list, not a generic "safe regex" heuristic.
 * Slash boundaries isolate variable segments; a final wildcard can only
 * backtrack across one bounded tail and fixed literals. Consequently the
 * vetted engine pattern cannot have nested/overlapping unbounded repetitions.
 * No unvalidated pattern is ever passed to RegExp.
 */
export function compileRedirectPattern(value: unknown): RegExp | null {
    if (typeof value !== 'string' || value.length > MAX_REDIRECT_PATTERN_LENGTH || !value.startsWith('^') || !value.endsWith('$')
        || /[\u0000-\u001f\u007f-\u009f]/.test(value)) return null;
    let body = value.slice(1, -1);
    if (body.startsWith('\\/')) body = body.slice(1);
    if (!body.startsWith('/') || body.startsWith('//')) return null;
    body = body.slice(1);
    // A trailing optional slash is a common legacy redirect form. Public
    // matching removes trailing slashes; the optional slash is inherently bounded.
    if (body.endsWith('\\/?')) body = body.slice(0, -3);
    else if (body.endsWith('/?')) body = body.slice(0, -2);
    const segments = splitSegments(body);
    if (!segments || !segments.length || segments.length > 40 || segments.some(segment => !segment)) return null;
    let captures = 0;
    for (const [index, segment] of segments.entries()) {
        const count = segmentCaptures(segment, index === segments.length - 1);
        if (count === null) return null;
        captures += count;
        if (captures > MAX_CAPTURES) return null;
    }
    // Catch invalid syntax edge cases in the already tiny, vetted language.
    try { return new RegExp(value, 'i'); } catch { return null; }
}

/**
 * Reproduce useful JS replacement tokens with a bounded output. Without this
 * a 2k-character template repeating $1 could allocate megabytes per failed rule.
 * Match is always anchored; pre-match and post-match tokens are empty.
 */
function boundedReplacement(template: string, match: RegExpExecArray): string | null {
    if (template.length > MAX_REDIRECT_PATH_LENGTH) return null;
    let result = '';
    for (let i = 0; i < template.length; i++) {
        let part = template[i];
        if (part === '$') {
            const next = template[i + 1];
            if (next === '$') { part = '$'; i++; }
            else if (next === '&') { part = match[0]; i++; }
            else if (next === '`' || next === "'") { part = ''; i++; }
            else if (next && /^[0-9]$/.test(next)) {
                const following = template[i + 2];
                const double = following && /^[0-9]$/.test(following) ? Number(next + following) : 0;
                const single = Number(next);
                if (double > 0 && double < match.length) { part = match[double] ?? ''; i += 2; }
                else if (single > 0 && single < match.length) { part = match[single] ?? ''; i++; }
            }
        }
        if (result.length + part.length > MAX_REDIRECT_PATH_LENGTH) return null;
        result += part;
    }
    return result;
}

export function resolveRedirectPattern(pattern: unknown, source: string, destination: unknown): string | null {
    if (!boundedRedirectPath(source) || typeof destination !== 'string' || destination.length > MAX_REDIRECT_PATH_LENGTH) return null;
    const compiled = compileRedirectPattern(pattern);
    if (!compiled) return null;
    const match = compiled.exec(source);
    if (!match || match[0] !== source) return null;
    return safeInternalPath(boundedReplacement(destination, match));
}

/** Active rule validation lives at write preflight too; admins may disable unsafe legacy rows. */
export function activeRedirectRuleError(next: Record<string, unknown>): { field: 'source' | 'destination'; message: string } | null {
    if (next.status !== undefined && next.status !== 'active') return null;
    if (next.isRegex !== undefined && next.isRegex !== false && !compileRedirectPattern(next.source)) {
        return { field: 'source', message: 'Use an anchored path rule such as ^/old/([^/]+)$ or ^/old/(.*)$. Nested repetitions, alternatives, lookarounds and backreferences are not supported.' };
    }
    if (typeof next.destination !== 'string' || next.destination.length > MAX_REDIRECT_PATH_LENGTH || !safeInternalPath(next.destination)) {
        return { field: 'destination', message: 'Use a same-site destination path beginning with one slash.' };
    }
    return null;
}
