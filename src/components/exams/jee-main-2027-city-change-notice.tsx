'use client';

import { useSyncExternalStore } from 'react';
import { SafeLink } from '@/components/shared/safe-link';

const notice = 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2027/01/20270102685787604.pdf';
const portal = 'https://jeemain.nta.nic.in/';
const deadline = '2027-01-04T23:50:00+05:30';
const deadlineMs = Date.parse(deadline);

type WindowStatus = 'checking' | 'within' | 'closed';

function getStatus(): WindowStatus {
    return Date.now() < deadlineMs ? 'within' : 'closed';
}

function getServerStatus(): WindowStatus {
    // These guides are prerendered and cached. Never freeze a live action in HTML.
    return 'checking';
}

function subscribe(notify: () => void) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    function refresh() {
        clearTimeout(timer);
        notify();
        const remaining = deadlineMs - Date.now();
        // Wake exactly at the deadline; recheck periodically for device clock changes.
        if (remaining > 0) timer = setTimeout(refresh, Math.min(remaining, 60_000));
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
        clearTimeout(timer);
        document.removeEventListener('visibilitychange', refresh);
        window.removeEventListener('focus', refresh);
        window.removeEventListener('pageshow', refresh);
    };
}

/** Exact 2027 Session 1 issuer exception, independent of the scheduled calendar. */
export function JeeMain2027CityChangeNotice({ nested = false }: { nested?: boolean }) {
    const Heading = nested ? 'h3' : 'h2';
    const status = useSyncExternalStore(subscribe, getStatus, getServerStatus);
    const closed = status === 'closed';

    return (
        <section
            aria-label="JEE Main 2027 Session 1 exam-city notice"
            className={`min-w-0 rounded-2xl border p-4 sm:p-5 ${closed ? 'border-line bg-muted/40' : 'border-amber-200 bg-amber-50'}`}
        >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">NTA notice · 2 January 2027</p>
                <span aria-live="polite" className="rounded-full border border-line bg-white px-2.5 py-1 text-xs font-semibold text-ink">
                    {closed ? 'Listed deadline passed' : status === 'within' ? 'Within stated window' : 'Check official portal'}
                </span>
            </div>
            <Heading className="mt-2 break-words text-lg font-extrabold text-ink">JEE Main 2027 Session 1: limited exam-city change</Heading>
            <p className="mt-1 text-sm font-bold text-ink">
                NTA deadline: <time dateTime={deadline}>4 January 2027, 11:50 PM IST</time>
            </p>
            {closed ? (
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                    The deadline in the 2 January notice has passed. The option was limited to candidates assigned their third or fourth preference, or a city outside their four preferences. Check the issuer for any newer notice.
                </p>
            ) : (
                <>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                        NTA offered this option to 43,187 candidates assigned their third or fourth preferred exam city, or a city outside all four choices. Candidates assigned their first or second preference are not eligible.
                    </p>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink-soft">
                        <li>Only eligible candidates can see cities with seats available in the official candidate portal.</li>
                        <li>Seats are first come, first served. A submitted choice is final.</li>
                        <li>Without a new choice by the deadline, the city on the 30 December slip remains assigned.</li>
                    </ul>
                </>
            )}
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                The advance city slip was issued on 30 December 2026. It is not the admit card; NTA issues that separately, and the city, centre, date and shift on the admit card are final.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
                {status === 'within' ? (
                    <SafeLink href={portal} className="min-h-11 max-w-full rounded-xl bg-navy px-3 py-2 text-sm font-bold text-white hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">
                        Check eligible city options on NTA
                    </SafeLink>
                ) : null}
                <SafeLink href={notice} className="min-h-11 max-w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">
                    Read 2 January NTA notice (PDF)
                </SafeLink>
            </div>
        </section>
    );
}
