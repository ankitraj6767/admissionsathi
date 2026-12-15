import 'server-only';
import { AsyncLocalStorage } from 'node:async_hooks';

interface ReadState {
    failed: boolean;
    parent?: ReadState;
}

const reads = new AsyncLocalStorage<ReadState>();

/** A handled database failure is still a failure for the persistent data cache. */
export function markReadFailure(): void {
    if (process.env.NEXT_PHASE === 'phase-production-build' && process.env.MONGODB_URI) {
        throw new Error('Refusing to publish static content after a database read failed.');
    }
    let state = reads.getStore();
    while (state) {
        state.failed = true;
        state = state.parent;
    }
}

/** Carries the request's graceful fallback out of a rejected cache fill. */
export class UncacheableRead<T> extends Error {
    // Next logs rejected background refreshes. Keep the fallback out of error
    // inspection so a cache miss does not format or log the underlying records.
    readonly #fallback: T;

    constructor(fallback: T) {
        super('Database read failed; this fallback must not be cached.');
        this.name = 'UncacheableRead';
        this.#fallback = fallback;
    }

    getFallback(): T {
        return this.#fallback;
    }
}

export async function withHealthyReads<T>(load: () => Promise<T>): Promise<T> {
    const state: ReadState = { failed: false, parent: reads.getStore() };
    return reads.run(state, async () => {
        const result = await load();
        if (state.failed) throw new UncacheableRead(result);
        return result;
    });
}
