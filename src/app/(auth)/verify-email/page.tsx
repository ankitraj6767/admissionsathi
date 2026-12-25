import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { getCurrentActor } from '@/lib/auth/session';
import { MailboxVerificationForm } from '@/components/auth/mailbox-verification-form';

export const metadata: Metadata = { title: 'Verify account email', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default async function VerifyEmailPage() {
    const actor = await getCurrentActor();
    return (
        <div>
            <h1 className="font-display text-[24px] font-extrabold text-navy-800">Verify account email</h1>
            {actor ? <>
                <p className="mt-2 break-words text-sm leading-relaxed text-ink-soft">You are signed in as <strong>{actor.email}</strong>. Verify only if you requested the link for this account. The link alone does not change your account or subscription.</p>
                <MailboxVerificationForm/>
            </> : <>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">Sign in to the same account in this browser, then reopen the original email link. Opening this page does not verify an address. Your private link is not sent to the sign-in page.</p>
                <Link href="/login" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-navy-800 px-4 text-sm font-bold text-white">Sign in</Link>
            </>}
        </div>
    );
}
