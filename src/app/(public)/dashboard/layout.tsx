import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { Icon } from '@/components/ui/icon';
import { requireAuthPage } from '@/lib/auth/session';
import { DashboardNav } from '@/components/dashboard/dashboard-nav';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
    const actor = await requireAuthPage('/login');
    const firstName = actor.name?.trim().split(/\s+/)[0];

    return (
        <>
            <PageHeader
                variant="directory"
                eyebrow="Your student account"
                title={firstName ? `Hi, ${firstName}` : 'Your dashboard'}
                description="Your saved items, counselling bookings, predictor runs and planning tools — in one place."
                breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Dashboard' }]}
                actions={
                    <Link
                        href="/book-counselling"
                        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy px-4 text-sm font-bold text-white hover:bg-navy-800"
                    >
                        <Icon name="CalendarCheck" className="h-4 w-4" />
                        Book counselling
                    </Link>
                }
            />

            <div className="shell py-6">
                <div className="grid min-w-0 gap-5 lg:grid-cols-[236px_minmax(0,1fr)]">
                    <DashboardNav />
                    <div className="min-w-0">{children}</div>
                </div>
            </div>
        </>
    );
}
