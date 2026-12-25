import { describe, expect, it, vi } from 'vitest';
import { createDecisionLocalStore } from '@/lib/decision-local-store';
import { createDecisionCandidate, DECISION_STORAGE_KEY, decodeDecisionWorksheet, encodeDecisionWorksheet, emptyDecisionWorksheet } from '@/lib/college-decision';

function stores() {
    let value: string | null = null;
    const storage = { getItem: vi.fn(() => value), setItem: vi.fn((_key: string, next: string) => { value = next; }) } as unknown as Storage;
    const a = createDecisionLocalStore(() => storage);
    const b = createDecisionLocalStore(() => storage);
    a.subscribe(() => {});
    b.subscribe(() => {});
    return { a, b, storage, stored: () => value, replace: (next: string | null) => { value = next; } };
}
describe('decision worksheet local store', () => {
    it('reads the latest persisted revision before each independent field edit', () => {
        const { a, b, stored, storage } = stores();
        expect(storage.setItem).not.toHaveBeenCalled();
        a.mutate(current => ({ ok: true, state: { ...current, candidates: [createDecisionCandidate('A', 'a')] } }));
        b.mutate(current => ({ ok: true, state: { ...current, weights: { ...current.weights, career: 3 } } }));
        a.mutate(current => ({ ok: true, state: { ...current, weights: { ...current.weights, programme: 2 } } }));
        expect(decodeDecisionWorksheet(stored())).toMatchObject({ candidates: [{ id: 'a' }], weights: { career: 3, programme: 2 } });
    });
    it('retains readable state and session changes after malformed storage, never overwriting', () => {
        const { a, replace, stored, storage } = stores();
        a.mutate(current => ({ ok: true, state: { ...current, candidates: [createDecisionCandidate('A', 'a')] } }));
        replace('{"version":99}');
        a.refresh();
        expect(a.getSnapshot().persistent).toBe(false);
        a.mutate(current => ({ ok: true, state: { ...current, weights: { ...current.weights, career: 3 } } }));
        expect(stored()).toBe('{"version":99}');
        replace(encodeDecisionWorksheet(emptyDecisionWorksheet()));
        a.refresh();
        expect(a.getSnapshot().state).toMatchObject({ candidates: [{ id: 'a' }], weights: { career: 3 } });
        expect(storage.setItem).toHaveBeenCalledTimes(1);
    });
    it('does not reopen persistence or discard session edits after a write failure', () => {
        const { a, b, storage } = stores();
        vi.mocked(storage.setItem).mockImplementationOnce(() => { throw new Error('quota'); });
        a.mutate(current => ({ ok: true, state: { ...current, candidates: [createDecisionCandidate('A', 'a')] } }));
        b.mutate(current => ({ ok: true, state: { ...current, candidates: [createDecisionCandidate('B', 'b')] } }));
        a.refresh();
        expect(a.getSnapshot()).toMatchObject({ persistent: false, state: { candidates: [{ id: 'a' }] } });
        expect(storage.setItem).toHaveBeenLastCalledWith(DECISION_STORAGE_KEY, expect.stringContaining('"id":"b"'));
    });
});
