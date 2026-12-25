import { decodePlans, encodePlans, isDuplicatePlan, MAX_PLAN_ITEMS, type PlanItem } from '@/lib/admission-planner';

const BACKUP_KIND = 'admission-sathi-personal-planner';
export const MAX_PLANNER_BACKUP_BYTES = 256 * 1024;

/** Explicit portability file. Positive projection excludes unrelated browser
 * keys, account IDs, tokens and other data. Local plan IDs preserve calendar UIDs. */
export function encodePlannerBackup(items: PlanItem[]): string {
    const plans = items.map(({ id, college, programme, targetDate, catalogueSlug, status, completed }) => ({
        id, college, programme, targetDate, ...(catalogueSlug ? { catalogueSlug } : {}), status, completed,
    }));
    return JSON.stringify({ format: BACKUP_KIND, version: 1, items: plans }, null, 2);
}

export function decodePlannerBackup(raw: string): PlanItem[] | null {
    if (raw.length > MAX_PLANNER_BACKUP_BYTES || new TextEncoder().encode(raw).length > MAX_PLANNER_BACKUP_BYTES) return null;
    try {
        const value: unknown = JSON.parse(raw);
        if (!value || typeof value !== 'object' || !('format' in value) || value.format !== BACKUP_KIND
            || !('version' in value) || value.version !== 1 || !('items' in value) || !Array.isArray(value.items)) return null;
        // Existing strict planner validator handles date, enum, identity, IDs,
        // duplicate records, caps and canonical positive field projection.
        return decodePlans(JSON.stringify({ version: value.version, items: value.items }));
    } catch { return null; }
}

export type PlannerBackupMerge =
    | { ok: true; items: PlanItem[]; added: number; skipped: number }
    | { ok: false; error: string };

/** Merge-only restore. Current browser records win even if the imported
 * duplicate has a newer status or a different ID; no existing plan is deleted
 * or overwritten. Collision-only local IDs are allocated without user data. */
export function mergePlannerBackup(current: PlanItem[], incoming: PlanItem[]): PlannerBackupMerge {
    // Validate both the current in-browser snapshot and decoded input against
    // the actual storage format, never accept a malformed mutation.
    if (decodePlans(encodePlans(current)) === null || decodePlans(encodePlans(incoming)) === null) {
        return { ok: false, error: 'The planner records could not be validated. No plans changed.' };
    }
    const items = [...current];
    const ids = new Set(current.map(item => item.id));
    let added = 0, skipped = 0, suffix = 1;
    for (const plan of incoming) {
        if (isDuplicatePlan(items, plan)) { skipped++; continue; }
        if (items.length >= MAX_PLAN_ITEMS) {
            return { ok: false, error: `This import would exceed the ${MAX_PLAN_ITEMS}-plan limit. No plans changed. Remove unneeded plans before trying again.` };
        }
        let id = plan.id;
        if (ids.has(id)) {
            do { id = `restored-${suffix++}`; } while (ids.has(id));
        }
        ids.add(id);
        items.push({ ...plan, id, completed: [...plan.completed] });
        added++;
    }
    return { ok: true, items, added, skipped };
}

export function downloadPlannerBackup(items: PlanItem[]) {
    if (items.length === 0) return;
    const raw = encodePlannerBackup(items);
    if (decodePlannerBackup(raw) === null) throw new Error('Invalid or oversized planner backup');
    const blob = new Blob([raw], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob), anchor = document.createElement('a');
    try {
        anchor.href = url;
        anchor.download = 'admission-sathi-personal-planner.json';
        document.body.appendChild(anchor);
        anchor.click();
    } finally {
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
}

/** Browser FileReader reads only the file explicitly selected by the student.
 * No fetch, remote upload, token, or external analytics. */
export function readPlannerBackupFile(file: File): Promise<PlanItem[] | null> {
    if (file.size > MAX_PLANNER_BACKUP_BYTES || file.size === 0) return Promise.resolve(null);
    return new Promise(resolve => {
        const reader = new FileReader();
        reader.onerror = reader.onabort = () => resolve(null);
        reader.onload = () => resolve(typeof reader.result === 'string' ? decodePlannerBackup(reader.result) : null);
        reader.readAsText(file);
    });
}
