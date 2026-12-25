import type { Metadata } from 'next';
import { NewsletterLinkForm } from '@/components/forms/newsletter-link-form';
import { IntentLink as Link } from '@/components/ui/intent-link';

export const metadata: Metadata = { title: 'Confirm email subscription', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function NewsletterConfirmPage() {
    return (
        <section className="mx-auto max-w-xl space-y-5 px-4 py-12 sm:py-20">
            <h1 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">Confirm optional email updates</h1>
            <p className="leading-relaxed text-ink-soft">If you requested the Admission Sathi email subscription, use the button below. Opening this page does not change your preferences. If you did not request updates, close this page.</p>
            <NewsletterLinkForm purpose="confirm" />
            <p className="text-sm text-ink-soft">Need help or want to stop earlier guest updates? <Link href="/contact" className="font-semibold text-navy-700 underline">Contact support</Link>.</p>
        </section>
    );
}
