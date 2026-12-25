'use client';

import { useState, type FormEvent } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { Button } from '@/components/ui/button';
import { verifyMailboxAction } from '@/actions/mailbox-verification.actions';

export function MailboxVerificationForm() {
    const [pending, setPending] = useState(false);
    const [done, setDone] = useState(false);
    const [notice, setNotice] = useState('');

    async function verify(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (done || pending) return;
        // A mail preview or opening the GET route never posts this private link.
        const token = new URLSearchParams(window.location.hash.slice(1)).get('token');
        if (!token) { setNotice('Open the complete link from your verification email and try again.'); return; }
        setPending(true); setNotice('');
        try {
            const result = await verifyMailboxAction(token);
            setNotice(result.ok ? result.message ?? 'Email verified.' : result.error);
            if (result.ok) {
                setDone(true);
                window.history.replaceState(null, '', '/verify-email');
            }
        } catch { setNotice('Unable to verify this email. Try again or request a fresh link.'); }
        finally { setPending(false); }
    }

    if (done) return (
        <div className="mt-5 space-y-3">
            <p role="status" className="rounded-xl border border-line bg-navy-50 p-3 text-sm font-semibold text-navy-900">{notice}</p>
            <Link href="/dashboard/profile" className="inline-flex min-h-11 items-center rounded-xl bg-navy-800 px-4 text-sm font-bold text-white">Return to profile</Link>
        </div>
    );
    return (
        <form onSubmit={verify} className="mt-5 space-y-3">
            <Button type="submit" variant="primary" size="lg" full loading={pending}>Verify my email</Button>
            {notice ? <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-alert">{notice}</p> : null}
            <Link href="/dashboard/profile" className="inline-flex min-h-11 items-center text-sm font-semibold text-navy-700 underline">Request a fresh link from your profile</Link>
        </form>
    );
}
