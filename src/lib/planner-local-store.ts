import { decodePlans, encodePlans, PLANNER_STORAGE_KEY, type PlanItem } from './admission-planner';

export type PlannerMutation = { ok: true; items: PlanItem[] } | { ok: false; error: string };
type Snapshot = { items: PlanItem[] | null; storageAvailable: boolean };
const initial: Snapshot = { items: null, storageAvailable: true };

/**
 * The browser remains authoritative until a read/write fails. No writes on
 * hydration or storage events. Each explicit edit reads current storage first
 * and transforms the latest list, rather than replacing an old rendered card.
 * localStorage is not transactional across simultaneous tabs; this narrows
 * races without implying cross-tab atomicity or storing anything remotely.
 */
export function createPlannerLocalStore(getStorage: () => Storage) {
    let snapshot = initial;
    let sessionOnly = false;
    const listeners = new Set<() => void>();
    function publish(next: Snapshot) {
        snapshot = next;
        for (const listener of listeners) listener();
    }

    function readLatest() {
        if (sessionOnly) return snapshot.items ?? [];
        try {
            const items = decodePlans(getStorage().getItem(PLANNER_STORAGE_KEY));
            if (items === null) throw new Error('Unrecognised planner storage');
            if (snapshot.items === null || encodePlans(snapshot.items) !== encodePlans(items)) {
                publish({ items, storageAvailable: true });
            }
            return items;
        } catch {
            // Do not overwrite damaged storage or discard unsaved session edits
            // on a later storage event. Reload explicitly to retry persistence.
            sessionOnly = true;
            const items = snapshot.items ?? [];
            publish({ items, storageAvailable: false });
            return items;
        }
    }

    return {
        getSnapshot: () => snapshot,
        getServerSnapshot: () => initial,
        subscribe(listener: () => void) {
            listeners.add(listener);
            readLatest();
            return () => { listeners.delete(listener); };
        },
        refresh: readLatest,
        mutate(transform: (items: PlanItem[]) => PlannerMutation): PlannerMutation {
            if (snapshot.items === null) return { ok: false, error: 'Wait for your planner to finish loading.' };
            const current = readLatest();
            const result = transform(current);
            if (!result.ok) return result;
            if (!sessionOnly) {
                try {
                    getStorage().setItem(PLANNER_STORAGE_KEY, encodePlans(result.items));
                } catch {
                    sessionOnly = true;
                }
            }
            publish({ items: result.items, storageAvailable: !sessionOnly });
            return result;
        },
    };
}
