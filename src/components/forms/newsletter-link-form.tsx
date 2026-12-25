'use client';

import { useState, type FormEvent } from 'react';
import { updateNewsletterPreferenceAction } from '@/actions/newsletter.actions';
import { Button } from '@/components/ui/button';

export function NewsletterLinkForm({ purpose }: { purpose: 'confirm' | 'unsubscribe' }) {
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState('');
    const [done, setDone] = useState(false);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy || done) return;
        // The fragment is never sent during page navigation. Only this explicit
        // button click reads and posts the capability; no GET state changes.
        const token = new URLSearchParams(window.location.hash.slice(1)).get('token');
        if (!token) { setNotice('Open the full link from your verification email, then try again.'); return; }
        setBusy(true); setNotice('');
        try {
            const result = await updateNewsletterPreferenceAction({ purpose, token });
            setNotice(result.ok ? result.message ?? 'Request processed.' : result.error);
            if (result.ok) {
                setDone(true);
                window.history.replaceState(null, '', window.location.pathname + window.location.search);
            }
        } catch {
            setNotice('The request could not be completed. Try again later.');
        } finally { setBusy(false); }
    }

    return (
        <form onSubmit={submit} className="space-y-4">
            <Button type="submit" variant="primary" loading={busy} disabled={done}>
                {purpose === 'confirm' ? 'Confirm email subscription' : 'Opt out of email subscription'}
            </Button>
            {notice ? <p role={done ? 'status' : 'alert'} className="rounded-xl border border-line bg-white p-3 text-sm text-ink">{notice}</p> : null}
        </form>
    );
}
