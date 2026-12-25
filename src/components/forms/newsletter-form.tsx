'use client';

import { useState, type FormEvent } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { requestNewsletterOptInAction } from '@/actions/newsletter.actions';
import { Button } from '@/components/ui/button';

export function NewsletterForm({ available = false }: { available?: boolean }) {
    const [email, setEmail] = useState('');
    const [consent, setConsent] = useState(false);
    const [pending, setPending] = useState(false);
    const [notice, setNotice] = useState('');
    const [success, setSuccess] = useState(false);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (pending || !consent) return;
        setPending(true); setNotice('');
        try {
            const result = await requestNewsletterOptInAction({ email, consent });
            setSuccess(result.ok);
            setNotice(result.ok ? result.message ?? 'Check your inbox for the confirmation if needed.' : result.error);
            if (result.ok) { setEmail(''); setConsent(false); }
        } catch {
            setSuccess(false); setNotice('The request could not be completed. Try again later.');
        } finally { setPending(false); }
    }

    return (
        <div className="space-y-3">
            {available ? (
                <form onSubmit={submit} className="space-y-3">
                    <label htmlFor="newsletter-email" className="block text-sm font-semibold text-white">Email address</label>
                    <input id="newsletter-email" type="email" required maxLength={254} autoComplete="email" value={email}
                        onChange={event => setEmail(event.target.value)} placeholder="you@example.com"
                        className="h-11 w-full rounded-xl border border-white/25 bg-white/10 px-4 text-sm text-white outline-none placeholder:text-white/60 focus:ring-2 focus:ring-white/70" />
                    <label className="flex items-start gap-2 text-sm leading-relaxed text-white/85">
                        <input type="checkbox" required checked={consent} onChange={event => setConsent(event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-orange" />
                        I want optional emails about admissions, exams, counselling and scholarships. I understand I must confirm through email, and can opt out at any time.
                    </label>
                    <Button type="submit" variant="primary" loading={pending} disabled={!consent}>Request confirmation email</Button>
                    <p className="text-xs leading-relaxed text-white/75">A request isn’t an active subscription. Delivery can take time and a valid confirmation link expires after 72 hours.</p>
                    {notice ? <p role={success ? 'status' : 'alert'} className="rounded-xl bg-white/10 p-3 text-sm text-white">{notice}</p> : null}
                </form>
            ) : (
                <p className="text-sm text-white/80">Guest email subscriptions are currently paused. No email addresses are collected here.</p>
            )}
            <div className="flex flex-wrap gap-3 text-sm font-semibold">
                <Link href="/dashboard/profile" className="rounded-xl bg-white/10 px-4 py-3 text-white underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-white">Account alert preferences</Link>
                <Link href="/contact" className="rounded-xl px-4 py-3 text-white underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-white">Request email opt-out</Link>
            </div>
            <p className="text-xs text-white/75">Use the opt-out link in a verification email. For previous signups or a missing link, choose “Privacy or email opt-out” in the contact form for manual review.</p>
        </div>
    );
}
