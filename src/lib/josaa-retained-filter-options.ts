/** Keep the exact current selection visible even when the next source scope
 * contains no such value. No fallback rank pool or inferred permission. */
export function josaaRetainedOptions(available:readonly string[],selected:string) {
    return [
        ...available.map(value=>({value,label:value})),
        ...(!available.includes(selected)?[{value:selected,label:selected+' (not in selected extract)'}]:[]),
    ];
}
