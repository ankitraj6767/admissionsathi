import { describe, expect, it } from 'vitest';
import { createPlan, MAX_PLAN_ITEMS, type PlanItem } from '@/lib/admission-planner';
import { decodePlannerBackup, encodePlannerBackup, mergePlannerBackup, MAX_PLANNER_BACKUP_BYTES } from '@/lib/planner-backup';
import { createPlannerLocalStore } from '@/lib/planner-local-store';

const plan = (id: string, college: string, extra: Partial<PlanItem> = {}): PlanItem => ({
    ...createPlan({ college, programme: 'B.Tech', targetDate: '2030-02-28' }, id), ...extra,
});

describe('private planner portable backup', () => {
    it('round trips complete personal planning state with only the positive fields', () => {
        const item = plan('local-id', 'College A', { status: 'applied', completed: ['research', 'submit'], catalogueSlug: 'college-a' });
        const raw = encodePlannerBackup([{ ...item, privateToken: 'should-not-export' } as PlanItem]);
        expect(raw).not.toContain('privateToken');
        expect(raw).not.toContain('should-not-export');
        expect(decodePlannerBackup(raw)).toEqual([item]);
    });

    it('rejects wrong format/version, invalid dates, malformed IDs and oversized input', () => {
        expect(decodePlannerBackup('not json')).toBeNull();
        expect(decodePlannerBackup(JSON.stringify({ version: 1, items: [] }))).toBeNull();
        expect(decodePlannerBackup(encodePlannerBackup([plan('one', 'College', { targetDate: '2030-02-31' })]))).toBeNull();
        expect(decodePlannerBackup(encodePlannerBackup([plan('../x', 'College')]))).toBeNull();
        expect(decodePlannerBackup('x'.repeat(MAX_PLANNER_BACKUP_BYTES + 1))).toBeNull();
        expect(decodePlannerBackup(encodePlannerBackup([plan('a', 'College'), plan('b', 'College')]))).toBeNull();
    });

    it('explicit merge preserves local records/progress and allocates ID collision only for missing plans', () => {
        const current = [plan('id-1', 'College A', { status: 'offered', completed: ['research'] })];
        const incoming = [plan('id-2', ' college a ', { status: 'closed' }), plan('id-1', 'College B', { status: 'applied' })];
        const result = mergePlannerBackup(current, incoming);
        expect(result.ok).toBe(true);
        if (!result.ok) throw Error('merge failed');
        expect(result).toMatchObject({ added: 1, skipped: 1 });
        expect(result.items[0]).toEqual(current[0]);
        expect(result.items[1]).toMatchObject({ id: 'restored-1', college: 'College B', status: 'applied' });
        expect(current).toHaveLength(1);
        expect(incoming[1].id).toBe('id-1');
        expect(mergePlannerBackup(result.items, incoming)).toMatchObject({ ok: true, added: 0, skipped: 2 });
    });

    it('rejects a capacity-exceeding restore without partial side effects', () => {
        const current = Array.from({ length: MAX_PLAN_ITEMS - 1 }, (_, i) => plan('current-' + i, 'College ' + i));
        const result = mergePlannerBackup(current, [plan('fresh-1', 'New A'), plan('fresh-2', 'New B')]);
        expect(result).toMatchObject({ ok: false, error: expect.stringContaining('No plans changed') });
        expect(current).toHaveLength(MAX_PLAN_ITEMS - 1);
    });

    it('allows explicit session-only restore and backup without rewriting corrupt persistent storage', () => {
        const writes: string[] = [];
        const storage = { getItem: () => 'bad existing value', setItem: (_key: string, value: string) => writes.push(value) } as unknown as Storage;
        const store = createPlannerLocalStore(() => storage);
        store.subscribe(() => undefined);
        const result = store.mutate(latest => mergePlannerBackup(latest, [plan('a', 'Session plan')]));
        expect(result.ok).toBe(true);
        expect(store.getSnapshot().storageAvailable).toBe(false);
        expect(writes).toEqual([]);
        expect(decodePlannerBackup(encodePlannerBackup(store.refresh()))).toMatchObject([{ college: 'Session plan' }]);
    });
});
