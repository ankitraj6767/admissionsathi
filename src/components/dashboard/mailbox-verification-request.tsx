'use client';

import { useState } from 'react';
import { MailCheck } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { Button } from '@/components/ui/button';
import { requestMailboxVerificationAction } from '@/actions/mailbox-verification.actions';

export function MailboxVerificationRequest({ available }: { available: boolean }) {
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState('');
    const [failed, setFailed] = useState(false);

    async function request() {
        if (busy || !available) return;
        setBusy(true); setNotice(''); setFailed(false);
        try {
            const result = await requestMailboxVerificationAction();
            setFailed(!result.ok);
            setNotice(result.ok ? result.message ?? 'Verification request queued, not yet delivered.' : result.error);
        } catch {
            setFailed(true); setNotice('Verification could not be requested. Try again later.');
        } finally { setBusy(false); }
    }

    return (
        <section className="min-w-0 rounded-2xl border border-navy-100 bg-white p-4 shadow-card sm:p-5" aria-labelledby="mailbox-verification-heading">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 basis-60">
                    <h3 id="mailbox-verification-heading" className="flex items-center gap-2 font-extrabold text-navy-900"><MailCheck className="h-5 w-5 shrink-0" aria-hidden/> Verify your account email</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">Prove access to the email currently on your account. It does not change your alert preferences or marketing consent; existing enabled email alerts may become eligible. It will not change your password or sign you out.</p>
                    {available ? <p className="mt-1.5 text-xs text-ink-soft">Request a private 48-hour link, then open it while signed in to this same account and confirm explicitly.</p>
                        : <p className="mt-2 rounded-xl bg-muted px-3 py-2 text-xs leading-relaxed text-ink-soft">Email verification delivery is currently unavailable. No verification message will be sent from this panel. You can still use your account. <Link href="/contact" className="font-semibold text-navy-700 underline">Contact support</Link> if you need help.</p>}
                </div>
                {available ? <Button type="button" variant="navy" size="md" loading={busy} onClick={request}>Request verification link</Button> : null}
            </div>
            {notice ? <p role={failed ? 'alert' : 'status'} className={`mt-3 rounded-xl p-3 text-sm ${failed ? 'bg-red-50 text-red-alert' : 'bg-navy-50 text-navy-800'}`}>{notice}</p> : null}
        </section>
    );
}
