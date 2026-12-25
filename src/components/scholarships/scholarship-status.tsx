'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { Badge } from '@/components/ui/primitives';
import { scholarshipWindowStatus } from '@/lib/scholarship-window';

/** Calendar-date deadlines are inclusive in India; do not invent a cutoff time. */
export function ScholarshipStatus({ deadline, opening = null }: { deadline: string | null; opening?: string | null }) {
    const subscribe = useCallback((notify: () => void) => {
        const timer=window.setInterval(notify,30_000);
        document.addEventListener('visibilitychange',notify);
        return ()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',notify);};
    }, []);
    const getSnapshot = useCallback(()=>scholarshipWindowStatus(opening,deadline,new Date()),[opening,deadline]);
    const status=useSyncExternalStore(subscribe,getSnapshot,()=> 'checking');
    if (!deadline) return <Badge tone="neutral">Check official portal</Badge>;
    if(status==='checking')return <span aria-live="polite" className="text-ink-soft">Check official portal</span>;
    if(status==='within')return <Badge tone="green">Within listed window</Badge>;
    if(status==='upcoming')return <Badge tone="navy">Not yet started</Badge>;
    if(status==='closed')return <Badge tone="neutral">Listed deadline passed</Badge>;
    return <Badge tone="neutral">Check official portal</Badge>;
}
