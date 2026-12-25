/** Fixed IST offset for the admin's datetime-local booking inputs. */
const IST_MINUTES = 330;

export function formatAdminIstDateTime(value: unknown): string {
    if (!value) return '';
    const date = value instanceof Date ? value : new Date(String(value));
    if (!Number.isFinite(date.getTime())) return '';
    const local = new Date(date.getTime() + IST_MINUTES * 60_000).toISOString().slice(0, 23);
    return local.replace(/\.000$/, '').replace(/:00$/, (match, offset) => offset === 16 ? '' : match);
}

/** Explicit-zone ISO values retain their instant; timezone-less form values are IST. */
export function parseAdminIstDateTime(value: unknown): Date {
    if (value instanceof Date) return value;
    if (typeof value !== 'string') return new Date(NaN);
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})?$/.exec(value);
    if (!m) return new Date(NaN);
    const [year, month, day, hour, minute, second] = m.slice(1, 7).map((part) => Number(part ?? 0));
    const millis = Number((m[7] ?? '').padEnd(3, '0'));
    if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || hour > 23 || minute > 59 || second > 59) return new Date(NaN);
    const utc = new Date(Date.UTC(year, month - 1, day, hour, minute, second, millis));
    if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) return new Date(NaN);
    let offset = IST_MINUTES;
    if (m[8] === 'Z') offset = 0;
    else if (m[8]) {
        const h = Number(m[8].slice(1, 3)), min = Number(m[8].slice(4, 6));
        if (h > 14 || min > 59 || (h === 14 && min > 0)) return new Date(NaN);
        offset = (m[8][0] === '-' ? -1 : 1) * (h * 60 + min);
    }
    return new Date(utc.getTime() - offset * 60_000);
}

export function istDayWindow(date: Date): { start: Date; end: Date; weekday: number; minute: number } {
    const local = new Date(date.getTime() + IST_MINUTES * 60_000);
    const start = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - IST_MINUTES * 60_000);
    return { start, end: new Date(start.getTime() + 86_400_000), weekday: local.getUTCDay(), minute: local.getUTCHours() * 60 + local.getUTCMinutes() };
}
