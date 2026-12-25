import { IntentLink as Link } from '@/components/ui/intent-link';

/** Keep the footer useful without collecting addresses for an inactive mailing list. */
export function NewsletterForm() {
    return (
        <div className="space-y-2">
            <p className="text-sm text-white/80">Guest email subscriptions are paused while we prepare verified subscription and unsubscribe controls.</p>
            <div className="flex flex-wrap gap-3 text-sm font-semibold">
                <Link href="/dashboard/profile" className="rounded-xl bg-white/10 px-4 py-3 text-white underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-white">
                    Account alert preferences
                </Link>
                <Link href="/contact" className="rounded-xl px-4 py-3 text-white underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-white">
                    Request email opt-out
                </Link>
            </div>
            <p className="text-xs text-white/75">For previous guest signups, choose “Privacy or email opt-out” in the contact form. Our team needs to review the request.</p>
        </div>
    );
}
