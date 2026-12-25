import { decodeDecisionWorksheet, DECISION_STORAGE_KEY, emptyDecisionWorksheet, encodeDecisionWorksheet, type DecisionWorksheet } from './college-decision';

type Snapshot = { state: DecisionWorksheet | null; persistent: boolean };
type Mutation = { ok: true; state: DecisionWorksheet } | { ok: false; error: string };
const initial: Snapshot = { state: null, persistent: true };

/** Refresh before an explicit edit. Browser storage is not a cross-tab transaction. */
export function createDecisionLocalStore(getStorage: () => Storage) {
    let snapshot = initial;
    let sessionOnly = false;
    const listeners = new Set<() => void>();
    function publish(next: Snapshot) {
        snapshot = next;
        listeners.forEach(listener => listener());
    }
    function readLatest(): DecisionWorksheet {
        if (sessionOnly) return snapshot.state ?? emptyDecisionWorksheet();
        try {
            const state = decodeDecisionWorksheet(getStorage().getItem(DECISION_STORAGE_KEY));
            if (!state) throw new Error('Unknown worksheet format');
            if (!snapshot.state || encodeDecisionWorksheet(state) !== encodeDecisionWorksheet(snapshot.state)) {
                publish({ state, persistent: true });
            }
            return state;
        } catch {
            // Retain the last readable data and all new unsaved edits. Never
            // overwrite malformed storage or silently switch back to it.
            sessionOnly = true;
            const state = snapshot.state ?? emptyDecisionWorksheet();
            publish({ state, persistent: false });
            return state;
        }
    }
    return {
        getSnapshot: () => snapshot,
        getServerSnapshot: () => initial,
        refresh: readLatest,
        subscribe(listener: () => void) {
            listeners.add(listener);
            readLatest();
            return () => { listeners.delete(listener); };
        },
        mutate(transform: (latest: DecisionWorksheet) => Mutation): Mutation {
            if (!snapshot.state) return { ok: false, error: 'Wait for the worksheet to finish loading.' };
            const result = transform(readLatest());
            if (!result.ok) return result;
            if (!sessionOnly) {
                try { getStorage().setItem(DECISION_STORAGE_KEY, encodeDecisionWorksheet(result.state)); }
                catch { sessionOnly = true; }
            }
            publish({ state: result.state, persistent: !sessionOnly });
            return result;
        },
    };
}
