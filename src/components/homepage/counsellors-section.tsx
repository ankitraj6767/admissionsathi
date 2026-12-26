import { IntentLink as Link } from '@/components/ui/intent-link';
import Image from 'next/image';
import { Badge, Card, SectionHeader } from '@/components/ui/primitives';
import { initials } from '@/lib/utils';
import { publicImageMode, publicMediaUrl } from '@/lib/media/public-gallery-media';
import { counsellorRequestState, recordedCounsellorExperience, recordedCounsellorRating, supportedCounsellorModes } from '@/lib/counselling/public-profile';
import type { CounsellorDoc } from '@/db/models/counselling.model';
import type { CounsellorsConfig } from '@/schemas/homepage.schema';

type HomeCounsellor=Pick<CounsellorDoc,'slug'|'name'|'designation'|'experienceYears'|'specializations'|'status'|'isDeleted'|'sessionModes'|'freeSessionMinutes'|'isAcceptingLeads'>&{photo?:{url:string;alt?:string};rating?:CounsellorDoc['rating']};

/** Recorded public profile summaries only. The receiving named-request page
 * checks current eligibility and slot preferences; a card is never a booking. */
export function CounsellorsSection({heading,description,ctaLabel,ctaUrl,counsellors,config}:{
    heading:string;description?:string;ctaLabel?:string;ctaUrl?:string;counsellors:HomeCounsellor[];config:Pick<CounsellorsConfig,'showRating'>;
}){
    return <Card as="section" aria-labelledby="counsellors-heading">
        <SectionHeader headingId="counsellors-heading" title={heading} description={description} ctaLabel={ctaLabel} ctaUrl={ctaUrl} compact/>
        {counsellors.length?<ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {counsellors.map(profile=>{
                const state=counsellorRequestState(profile);
                const canRequest=state==='request-preferences';
                const modes=supportedCounsellorModes(profile);
                const photo=publicMediaUrl(profile.photo?.url);
                const profileHref='/counsellors/'+encodeURIComponent(profile.slug);
                return <li key={profile.slug} className="min-w-0">
                    <article className="flex h-full min-w-0 flex-col items-start rounded-2xl border border-line bg-white p-3.5 transition-colors hover:border-navy-200">
                        {photo&&publicImageMode(photo)==='optimized'?<Image src={photo} alt={profile.photo?.alt??''} width={48} height={48} className="h-12 w-12 rounded-full border border-line object-cover"/>:
                            <span aria-hidden className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-navy-50 text-sm font-extrabold text-navy-700">{initials(profile.name)}</span>}
                        <h3 className="mt-1 break-words text-sm font-extrabold leading-snug text-ink"><Link href={profileHref} className="inline-flex min-h-11 items-center hover:underline focus-visible:outline focus-visible:outline-2">{profile.name}</Link></h3>
                        <p className="break-words text-xs text-ink-soft">{profile.designation||'Designation not recorded'}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                            <Badge tone={canRequest?'navy':'neutral'}>{canRequest?'Named requests supported':state==='not-accepting'?'Not accepting named requests':'Request options not confirmed'}</Badge>
                        </div>
                        <p className="mt-2 text-xs text-ink-soft">{recordedCounsellorExperience(profile.experienceYears)}{config.showRating?' · '+recordedCounsellorRating(profile.rating):''}</p>
                        {profile.specializations?.length?<p className="mt-2 break-words text-xs leading-relaxed text-ink-soft">{profile.specializations.slice(0,2).join(' · ')}</p>:null}
                        {modes.length>0&&<p className="mt-1 text-xs text-ink-soft">Listed request modes: {modes.join(', ')}</p>}
                        <div className="mt-auto w-full space-y-2 pt-3">
                            <Link href={canRequest?`/book-counselling?counsellor=${encodeURIComponent(profile.slug)}`:'/book-counselling'}
                                className="flex min-h-11 w-full items-center justify-center rounded-xl border border-line bg-navy px-3 py-2 text-center text-xs font-bold text-white hover:bg-navy-800 focus-visible:outline focus-visible:outline-2"
                                aria-label={canRequest?`Request preferred time with ${profile.name}`:`General counselling request (alternative to ${profile.name})`}>{canRequest?'Request preferred time':'General request'}</Link>
                            <p className="text-xs text-ink-soft">Appointment not confirmed.</p>
                        </div>
                    </article>
                </li>;
            })}
        </ul>:<div className="rounded-xl border border-dashed border-line bg-muted/30 p-3 text-sm text-ink-soft">
            No counsellor profiles are available here. <Link href="/counsellors" className="inline-flex min-h-11 items-center font-semibold text-navy-700 underline">Browse counsellor directory</Link> or <Link href="/book-counselling" className="inline-flex min-h-11 items-center font-semibold text-navy-700 underline">make a general request</Link>.
        </div>}
    </Card>;
}
