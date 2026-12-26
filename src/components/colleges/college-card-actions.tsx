'use client';

import { useRef, useState, useTransition } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { Bookmark, BookmarkCheck, GitCompare } from 'lucide-react';
import { useComparison } from '@/hooks/use-comparison';
import { toggleSavedItemAction } from '@/actions/saved.actions';
import { normalizeComparisonSlugs } from '@/lib/college-comparison';
import { cn } from '@/lib/utils';
import { track } from '@/lib/analytics/client';
import { ANALYTICS_EVENTS } from '@/lib/analytics/events';

/** Explicit compare and saved-account actions. The public card does not load or
 * cache a person's saved list. Before confirmation, saved state is unknown. */
export function CollegeCardActions({
    slug, name, id, className,
}: {
    slug: string; name: string; id: string; className?: string;
}) {
    const { has, add, remove, slugs, ready, storageAvailable } = useComparison(4);
    const entityKey = id + ':' + slug;
    const [entity,setEntity] = useState({key:entityKey,version:0});
    if (entity.key !== entityKey) setEntity({key:entityKey,version:entity.version+1});
    const scope = entity.version + ':' + entityKey;
    const [savedState, setSavedState] = useState<{ scope: string; saved: boolean } | null>(null);
    const saved = savedState?.scope === scope ? savedState.saved : null;
    const [feedback, setFeedback] = useState<{scope:string; text:string; signIn?:boolean} | null>(null);
    const notice = feedback?.scope === scope ? feedback : null;
    const [pending, startTransition] = useTransition();
    const locking = useRef(false);
    const inComparison = ready && has(slug);

    function onCompare() {
        if (!ready) return;
        if (inComparison) {
            remove(slug);
            setFeedback({scope,text:'Removed from comparison tray.'});
            return;
        }
        const result = add(slug);
        setFeedback({scope,text:result.ok?'Added to comparison tray.':result.error});
    }

    function onSave() {
        if (locking.current) return;
        locking.current = true;
        startTransition(async () => {
            const desiredSaved = saved !== true;
            try {
                const result = await toggleSavedItemAction({ entityType: 'college', entityId: id, entityName: name, entitySlug: slug, desiredSaved });
                if (result.ok) {
                    setSavedState({ scope, saved: result.data.saved });
                    setFeedback({ scope, text: result.data.saved ? result.data.changed === false ? 'Already in your saved items.' : 'Saved to your dashboard.' : 'Not in your saved items.' });
                    if (result.data.saved && result.data.changed) track({ name: ANALYTICS_EVENTS.collegeSave, properties: { type: 'college' } });
                } else {
                    setSavedState(null);
                    setFeedback({ scope, text: result.error, signIn: result.code === 'UNAUTHENTICATED' });
                }
            } catch {
                setSavedState(null);
                setFeedback({ scope, text: 'Could not confirm saved status. Try again.' });
            } finally { locking.current = false; }
        });
    }

    return (
        <div className={cn('flex min-w-0 flex-wrap items-center gap-2', className)}>
            <button type="button" onClick={onCompare} disabled={!ready} aria-pressed={ready ? inComparison : undefined}
                aria-label={`${inComparison ? 'Remove' : 'Add'} ${name} ${inComparison ? 'from' : 'to'} comparison tray`}
                className={cn('inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-navy-500 disabled:opacity-60',
                    inComparison ? 'border-orange-200 bg-orange-50 text-orange-700' : 'border-line bg-white text-ink hover:border-navy-200')}>
                <GitCompare className="h-4 w-4 shrink-0" aria-hidden />
                {inComparison ? 'Remove from compare' : 'Add to compare'}
            </button>
            <button type="button" onClick={onSave} disabled={pending} aria-pressed={saved ?? undefined}
                aria-label={saved ? `Remove ${name} from saved items` : `Save ${name} to your account`}
                className={cn('inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-navy-500 disabled:opacity-60',
                    saved ? 'border-green/40 bg-green-50 text-green' : 'border-line bg-white text-ink hover:border-navy-200')}>
                {saved ? <BookmarkCheck className="h-4 w-4 shrink-0" aria-hidden /> : <Bookmark className="h-4 w-4 shrink-0" aria-hidden />}
                {pending ? 'Checking…' : saved ? 'Saved' : 'Save'}
            </button>
            {ready && inComparison && slugs.length > 0 && (
                <Link href={`/compare-colleges?colleges=${normalizeComparisonSlugs(slugs).map(encodeURIComponent).join(',')}`}
                    aria-label={`Review comparison selection from ${name}`}
                    className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-navy-500">
                    Review {slugs.length} selected →
                </Link>
            )}
            {ready && storageAvailable === false && (inComparison || notice?.text.includes('comparison tray')) && <p className="basis-full text-xs text-ink-soft">Comparison storage unavailable; changes remain in this session only.</p>}
            {saved === true ? <p className="basis-full text-xs text-ink-soft">Removing this saved college also removes its evidence review requests.</p> : null}
            {notice && <div className="basis-full min-w-0 text-xs font-semibold text-ink-soft">
                <p role="status">{notice.text}</p>
                {notice.signIn ? <Link href="/login" className="inline-flex min-h-11 items-center text-navy-700 underline">Sign in to save college →</Link> : saved === true ? <Link href="/dashboard/saved" className="inline-flex min-h-11 items-center text-navy-700 underline">View saved items →</Link> : null}
            </div>}
        </div>
    );
}
