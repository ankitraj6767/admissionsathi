import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';

export const metadata: Metadata = {
    title: 'Choose a new password',
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
};
export default function ResetPasswordPage() {
    return (
        <div>
            <h1 className="font-display text-[24px] font-extrabold text-navy-800">Choose a new password</h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">Use your current private email link. Completing recovery signs out earlier sessions. Opening the link by itself does not change the account.</p>
            <ResetPasswordForm />
            <p className="mt-5 text-sm text-ink-soft">Expired or old link? <Link href="/forgot-password" className="font-bold text-navy-700 underline">Request a new password reset</Link>.</p>
        </div>
    );
}
