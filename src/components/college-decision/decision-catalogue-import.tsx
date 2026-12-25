'use client';

import { useEffect, useRef, useState } from 'react';
import { useComparison } from '@/hooks/use-comparison';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { normalizePlannerCatalogueSlugs, parsePlannerCatalogueResponse, type PlannerCatalogueResponse } from '@/lib/planner-catalogue';
import { type DecisionCandidate, validateDecisionCandidate } from '@/lib/college-decision';

export function DecisionCatalogueImport({ candidates, onAdd }: {
    candidates: DecisionCandidate[];
    onAdd: (name: string, slug: string) => void;
}) {
    const { slugs, ready } = useComparison();
    const [result, setResult] = useState<PlannerCatalogueResponse | null>(null);
    const [status, setStatus] = useState('');
    const active = useRef<AbortController | null>(null);
    useEffect(() => () => active.current?.abort(), []);
    async function review() {
        const requested = normalizePlannerCatalogueSlugs(slugs);
        if (!requested.length) return;
        active.current?.abort();
        const controller = new AbortController();
        active.current = controller;
        setResult(null);
        setStatus('Loading public college names…');
        try {
            const query = new URLSearchParams();
            requested.forEach(slug => query.append('slugs', slug));
            const response = await fetch('/api/admission-planner/catalogue?' + query, { credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: controller.signal });
            if (!response.ok) throw new Error('Catalogue unavailable');
            const parsed = parsePlannerCatalogueResponse(await response.json(), requested);
            if (!parsed) throw new Error('Invalid response');
            if (controller.signal.aborted) return;
            setResult(parsed);
            setStatus(parsed.missingCount ? 'Some colleges are no longer in the public catalogue.' : 'Review the colleges below, then add the ones you want.');
        } catch {
            if (!controller.signal.aborted) setStatus('Could not load public colleges. Retry or add a college manually.');
        }
    }
    return (
        <div className="rounded-xl border border-line bg-navy-50/40 p-4">
            <h3 className="font-bold text-navy-800">From your comparison tray</h3>
            <p className="mt-1 text-sm text-ink-soft">Review public college names before adding them. Only selected public college IDs are requested; no private worksheet details leave this browser.</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
                <button type="button" disabled={!ready || !slugs.length} onClick={review} className="min-h-11 rounded-lg border border-navy-600 px-4 py-2.5 text-sm font-bold text-navy-800 disabled:opacity-45">Review comparison colleges ({ready ? slugs.length : 0})</button>
                <Link href="/compare-colleges" className="text-sm font-semibold text-navy-700 underline">Public comparison</Link>
            </div>
            <p role="status" className="mt-2 text-xs text-ink-soft">{status}</p>
            {result && <ul className="mt-3 space-y-2">
                {result.colleges.map((college) => {
                    const unavailable = validateDecisionCandidate(candidates, college.name, college.slug);
                    return <li key={college.slug} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-white p-3">
                        <div className="min-w-0 break-words"><p className="font-semibold text-navy-800">{college.name}</p><p className="text-xs text-ink-soft">{college.location}</p>{unavailable && <p className="text-xs text-ink-soft">{unavailable}</p>}</div>
                        <button type="button" disabled={Boolean(unavailable)} onClick={() => onAdd(college.name, college.slug)} className="min-h-11 rounded-lg bg-navy-800 px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-40">Add {college.name}</button>
                    </li>;
                })}
            </ul>}
        </div>
    );
}
