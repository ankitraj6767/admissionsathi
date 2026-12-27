'use client';

import { useEffect, useRef, useState, type Ref } from 'react';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/field';
import { searchReferenceAction } from '@/actions/admin/crud.actions';

type Option = { label: string; value: string };

type ReferencePickerProps = {
    id: string;
    name: string;
    label: string;
    refModel: string;
    labelField: string;
    initialOptions: Option[];
    value: string;
    onChange: (value: string) => void;
    onBlur?: () => void;
    selectRef?: Ref<HTMLSelectElement>;
    invalid?: boolean;
    descriptionId?: string;
};

export function AdminReferencePicker(props: ReferencePickerProps) {
    // A different reference identity must not inherit the old picker’s
    // displayed choices or in-flight permission response.
    return <ReferencePicker key={JSON.stringify([props.id, props.name, props.refModel, props.labelField])} {...props} />;
}

function ReferencePicker({ id, name, label, refModel, labelField, initialOptions, value, onChange, onBlur, selectRef, invalid, descriptionId }: ReferencePickerProps) {
    const [query, setQuery] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [matches, setMatches] = useState<Option[] | null>(null);
    const [chosen, setChosen] = useState<Option | null>(null);
    const [pending, setPending] = useState(false);
    const [failed, setFailed] = useState(false);
    const [denied, setDenied] = useState(false);
    const revision = useRef(0);
    const mounted = useRef(true);
    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; revision.current += 1; };
    }, []);

    const visible = denied ? [] : matches ?? initialOptions;
    const current = value && !visible.some(option => option.value === value)
        ? (!denied && (chosen?.value === value ? chosen : initialOptions.find(option => option.value === value))) ||
            { value, label: 'Current linked record (not listed)' }
        : undefined;
    const options = current ? [current, ...visible] : visible;

    async function search() {
        const term = query.trim();
        if (!term || pending || denied || !refModel) return;
        const token = ++revision.current;
        setPending(true); setFailed(false);
        try {
            // Existing Server Action validates label/model and performs live
            // resource-read authorization before each bounded query.
            const result = await searchReferenceAction(refModel, labelField, term);
            if (!mounted.current) return;
            if (!result.ok && (result.code === 'FORBIDDEN' || result.code === 'UNAUTHENTICATED')) {
                // Reset invalidates stale search results, not an actual server
                // authorization denial for this mounted reference identity.
                // Fail closed until refresh, including other pending searches.
                revision.current += 1;
                setDenied(true);
                setMatches([]);
                setChosen(null);
                setPending(false);
                setFailed(false);
                return;
            }
            if (revision.current !== token) return;
            if (result.ok && result.data) {
                setSearchTerm(term);
                setMatches(result.data.options);
            } else setFailed(true);
        } catch {
            if (revision.current === token) setFailed(true);
        } finally {
            if (revision.current === token) setPending(false);
        }
    }

    function reset() {
        revision.current += 1;
        setQuery(''); setSearchTerm(''); setMatches(null); setFailed(false); setPending(false);
    }

    return <div className="space-y-2">
        {refModel && !denied ? <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Input type="search" id={id + '-search'} aria-label={'Search ' + label} value={query} maxLength={100}
                placeholder="Search all records by name…" className="min-w-0 flex-1"
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                        event.preventDefault(); event.stopPropagation(); void search();
                    }
                }} />
            <Button type="button" variant="outline" size="sm" disabled={!query.trim() || pending} onClick={() => void search()} aria-label={'Find ' + label}>Find</Button>
            {matches !== null || failed || pending ? <Button type="button" variant="ghost" size="sm" onClick={reset}>Reset choices</Button> : null}
        </div> : null}
        <Select ref={selectRef} id={id} name={name} placeholder="Not set" value={value} options={options} disabled={denied}
            invalid={invalid} aria-describedby={[id + '-reference-status', descriptionId].filter(Boolean).join(' ')} onBlur={onBlur} onChange={(event) => {
                const selected = event.target.value;
                setChosen(options.find(option => option.value === selected) ?? null);
                onChange(selected);
            }} />
        <p id={id + '-reference-status'} role="status" className="text-[11px] leading-relaxed text-ink-soft">
            {denied ? 'Target read permission is no longer available. Refresh before editing this relationship.'
                : pending ? 'Searching available records…'
                : failed ? 'Search temporarily unavailable. Current selection has not changed; retry.'
                : matches !== null ? matches.length ? `${matches.length} matching record${matches.length === 1 ? '' : 's'} shown for “${searchTerm}”. Refine the search if needed.` : `No records match “${searchTerm}”.`
                : 'Showing an initial selection. Search by name to find records beyond this list.'}
        </p>
    </div>;
}
