'use client';

import { useState, type FormEvent } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { resetPasswordAction } from '@/actions/account.actions';
import { resetPasswordSchema } from '@/schemas/auth.schema';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';

export function ResetPasswordForm() {
    const [password, setPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(false);
    const [notice, setNotice] = useState('');

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy || done) return;
        const token = new URLSearchParams(window.location.hash.slice(1)).get('token');
        if (!token) { setNotice('Open the full, current reset link from your email or request a fresh link.'); return; }
        const parsed = resetPasswordSchema.safeParse({ token, password, confirmPassword: confirmation });
        if (!parsed.success) { setNotice(parsed.error.issues[0]?.message ?? 'Check your new password.'); return; }
        setBusy(true); setNotice('');
        try {
            const result = await resetPasswordAction(parsed.data);
            setNotice(result.ok ? result.message ?? 'Password updated. Sign in again.' : result.error);
            if (result.ok) {
                setDone(true); setPassword(''); setConfirmation('');
                window.history.replaceState(null, '', '/reset-password');
            }
        } catch { setNotice('Unable to complete the request. Try again or request a new link.'); }
        finally { setBusy(false); }
    }

    if (done) return (
        <div className="mt-5 space-y-3">
            <p role="status" className="rounded-xl border border-line bg-white p-3 text-sm font-semibold text-ink">{notice}</p>
            <Link href="/login" className="inline-flex min-h-11 items-center rounded-xl bg-navy-800 px-5 text-sm font-bold text-white">Sign in again</Link>
        </div>
    );

    return (
        <form className="mt-6 space-y-4" onSubmit={submit}>
            <Field label="New password" htmlFor="rp-password" required>
                <Input id="rp-password" type="password" autoComplete="new-password" required minLength={8} maxLength={72}
                    value={password} onChange={event => setPassword(event.target.value)} aria-describedby="rp-password-hint" />
            </Field>
            <p id="rp-password-hint" className="text-xs text-ink-soft">Use at least 8 characters, an uppercase letter, a lowercase letter and a number. Maximum 72 bytes.</p>
            <Field label="Confirm new password" htmlFor="rp-confirm" required>
                <Input id="rp-confirm" type="password" required autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} />
            </Field>
            {notice ? <p role="alert" className="text-sm font-semibold text-red-alert">{notice}</p> : null}
            <Button type="submit" variant="primary" size="lg" full loading={busy}>Reset password</Button>
        </form>
    );
}
