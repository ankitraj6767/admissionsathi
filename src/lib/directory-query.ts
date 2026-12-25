/** Build shareable directory URLs without dropping unrelated search/facet selections. */
export function directoryHref(
    basePath: string,
    current: Record<string, string | undefined> | URLSearchParams,
    updates: Record<string, string | undefined> = {},
): string {
    const params = current instanceof URLSearchParams
        ? new URLSearchParams(current)
        : new URLSearchParams(Object.entries(current).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].length > 0));
    for (const [key, value] of Object.entries(updates)) {
        if (value) params.set(key, value);
        else params.delete(key);
    }
    // A new keyword/filter/sort always starts on page 1.
    if (!Object.hasOwn(updates, 'page')) params.delete('page');
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
}
