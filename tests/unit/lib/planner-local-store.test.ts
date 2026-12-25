import { describe, expect, it, vi } from 'vitest';
import { createPlan, encodePlans, PLANNER_STORAGE_KEY } from '@/lib/admission-planner';
import { createPlannerLocalStore } from '@/lib/planner-local-store';

const plan = createPlan({ college: 'College', programme: '', targetDate: '' }, 'one');
function setup(value: string | null = null) {
    let raw = value;
    const storage = { getItem: vi.fn(() => raw), setItem: vi.fn((_key: string, next: string) => { raw = next; }) };
    const store = createPlannerLocalStore(() => storage as unknown as Storage);
    return { store, storage, update: (next: string | null) => { raw = next; } };
}

describe('planner local store', () => {
    it('does not write on hydration, focus, or external storage notification', () => {
        const { store, storage, update } = setup();
        expect(store.getServerSnapshot().items).toBeNull();
        const unsub = store.subscribe(vi.fn());
        expect(store.getSnapshot().items).toEqual([]);
        update(encodePlans([plan]));
        expect(store.refresh()).toEqual([plan]);
        expect(storage.setItem).not.toHaveBeenCalled();
        unsub();
    });

    it('never writes corrupted data and preserves session changes after external recovery', () => {
        const { store, storage, update } = setup('{"version":999}');
        store.subscribe(vi.fn());
        expect(store.getSnapshot().storageAvailable).toBe(false);
        store.mutate((items) => ({ ok: true, items: [...items, plan] }));
        update(encodePlans([]));
        expect(store.refresh()).toEqual([plan]);
        expect(storage.setItem).not.toHaveBeenCalled();
    });

    it('keeps edits session-only after quota failure without losing them on focus', () => {
        const { store, storage, update } = setup();
        storage.setItem.mockImplementationOnce(() => { throw new Error('Quota exceeded'); });
        store.subscribe(vi.fn());
        expect(store.mutate((items) => ({ ok: true, items: [...items, plan] })).ok).toBe(true);
        expect(store.getSnapshot()).toEqual({ items: [plan], storageAvailable: false });
        update(null);
        expect(store.refresh()).toEqual([plan]);
        expect(storage.setItem).toHaveBeenCalledExactlyOnceWith(PLANNER_STORAGE_KEY, encodePlans([plan]));
    });
});
