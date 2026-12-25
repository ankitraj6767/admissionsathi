'use client';

/** Reload the current request rather than reconstructing an invalid or private query. */
export function RetryMatchButton({ className }: { className: string }) {
    return <button type="button" onClick={() => window.location.reload()} className={className}>Retry this request</button>;
}
