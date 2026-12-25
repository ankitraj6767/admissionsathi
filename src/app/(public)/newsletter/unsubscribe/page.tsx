import type { Metadata } from 'next';
import { NewsletterLinkForm } from '@/components/forms/newsletter-link-form';
import { IntentLink as Link } from '@/components/ui/intent-link';

export const metadata: Metadata = { title: 'Opt out of email subscription', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function NewsletterUnsubscribePage() {
    return (
        <section className="mx-auto max-w-xl space-y-5 px-4 py-12 sm:py-20">
            <h1 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">Stop optional newsletter emails</h1>
            <p className="leading-relaxed text-ink-soft">Use the button below to opt out using your private email link. This is separate from account security notices, counselling booking updates and your account alert settings.</p>
            <NewsletterLinkForm purpose="unsubscribe" />
            <p className="text-sm text-ink-soft">Missing your email link? <Link href="/contact" className="font-semibold text-navy-700 underline">Request a manual email opt-out</Link> or manage <Link href="/dashboard/profile" className="font-semibold text-navy-700 underline">account alerts</Link>.</p>
        </section>
    );
}
