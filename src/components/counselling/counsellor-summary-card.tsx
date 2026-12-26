import { IntentLink as Link } from '@/components/ui/intent-link';
import { Badge } from '@/components/ui/primitives';
import { initials } from '@/lib/utils';
import type { CounsellorSummary } from '@/lib/counselling/public-profile';

const button='inline-flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-xs font-bold focus-visible:outline-2 focus-visible:outline-navy-500';
export function CounsellorSummaryCard({profile}:{profile:CounsellorSummary}) {
    const canRequest=profile.requestState==='request-preferences';
    return <article className="flex h-full min-w-0 flex-col rounded-2xl border border-line bg-white p-4 shadow-card">
        <div className="flex min-w-0 items-start gap-3">
            <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-white">{initials(profile.name)}</span>
            <div className="min-w-0 flex-1">
                <h3 className="break-words font-extrabold text-ink [overflow-wrap:anywhere]"><Link href={`/counsellors/${profile.slug}`} className="inline-flex min-h-11 items-center hover:underline focus-visible:outline-2 focus-visible:outline-navy-500">{profile.name}</Link></h3>
                <p className="text-xs text-ink-soft">{profile.designation}</p>
            </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
            {profile.featured&&<Badge tone="solidOrange">Featured profile</Badge>}
            <Badge tone={canRequest?'navy':'neutral'}>{canRequest?'Named requests supported':profile.requestState==='not-accepting'?'Not accepting named requests':'Request options not confirmed'}</Badge>
        </div>
        <p className="mt-2 text-xs font-semibold text-ink-soft">{profile.rating} · {profile.experience}</p>
        <dl className="mt-3 space-y-2 rounded-xl bg-muted/35 p-3 text-sm">
            <div><dt className="text-xs text-ink-soft">Listed specialisations</dt><dd className="mt-1 break-words font-semibold text-ink">{profile.specializations.join(' · ')||'Not recorded'}</dd></div>
            <div><dt className="text-xs text-ink-soft">Listed languages</dt><dd className="mt-1 break-words font-semibold text-ink">{profile.languages.join(', ')||'Not recorded'}</dd></div>
            <div><dt className="text-xs text-ink-soft">Recorded request modes</dt><dd className="mt-1 font-semibold text-ink">{profile.sessionModes.join(', ')||'Not recorded'}</dd></div>
        </dl>
        {profile.bio&&<p className="mt-2 line-clamp-3 break-words text-sm leading-relaxed text-ink-soft">{profile.bio}</p>}
        <div className="mt-auto flex flex-wrap gap-2 pt-3">
            <Link href={`/counsellors/${profile.slug}`} aria-label={`View profile: ${profile.name}`} className={`${button} text-navy-700`}>View profile</Link>
            {canRequest?<Link href={`/book-counselling?counsellor=${encodeURIComponent(profile.slug)}`} aria-label={`Request preferred time with ${profile.name}`} className={`${button} bg-navy text-white hover:bg-navy-800`}>Request preferred time</Link>
                :<Link href="/book-counselling" className={`${button} text-navy-700`}>General request</Link>}
        </div>
        <p className="mt-2 text-xs text-ink-soft">Profile listing does not confirm an appointment or open time.</p>
    </article>;
}
