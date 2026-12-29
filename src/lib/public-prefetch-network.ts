/** Network Information is optional (e.g. Safari/Firefox do not expose it).
 * Unknown networks retain native AUTO; explicit data saving or slow 2G does
 * not spend bandwidth speculatively. This policy never controls navigation.
 */
type Connection = {
    saveData?: boolean;
    effectiveType?: string;
    addEventListener?: (type: 'change', listener: () => void) => void;
    removeEventListener?: (type: 'change', listener: () => void) => void;
};

function connection(): Connection | undefined {
    return typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { connection?: Connection }).connection;
}

export function permitsPublicSpeculation(): boolean {
    const network = connection();
    return !network?.saveData && !['slow-2g', '2g'].includes(network?.effectiveType ?? '');
}

// One browser listener for all currently mounted primary links.
const subscribers = new Set<() => void>();
let observed: Connection | undefined;
function notify() {
    subscribers.forEach(subscriber => subscriber());
}

export function subscribePublicPrefetchNetwork(subscriber: () => void) {
    subscribers.add(subscriber);
    if (subscribers.size === 1) {
        observed = connection();
        observed?.addEventListener?.('change', notify);
    }
    return () => {
        subscribers.delete(subscriber);
        if (!subscribers.size) {
            observed?.removeEventListener?.('change', notify);
            observed = undefined;
        }
    };
}

// The server cannot know browser-side data saving. Avoid arming the viewport
// observer until hydration has read the connection; keep the same anchor.
export const serverSpeculationDisabled = () => false;
