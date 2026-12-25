import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin/admin-shell';
import { requireStaffPage } from '@/lib/auth/session';
import { can } from '@/lib/auth/rbac';
import { getAdminBadgeCounts } from '@/services/admin/dashboard.service';
import { getSettings } from '@/services/settings.service';
import { resolveBranding } from '@/lib/branding';
import { siteMetadata } from '@/lib/site-metadata';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
    const settings = await getSettings();
    const branding = resolveBranding(settings);
    return {
        ...siteMetadata(settings),
        title: {
            default: `Admin — ${branding.name}`,
            template: `%s | ${branding.name} Admin`,
        },
        robots: { index: false, follow: false },
    };
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
    const actor = await requireStaffPage();

    const [badges, settings] = await Promise.all([
        getAdminBadgeCounts({
            leads: can(actor, 'lead.read'),
            reviews: can(actor, 'review.moderate'),
            articles: can(actor, 'article.read'),
        }),
        getSettings(),
    ]);

    return (
        <AdminShell
            actor={{
                name: actor.name,
                email: actor.email,
                roles: actor.roles,
                permissions: actor.permissions,
            }}
            badges={badges}
            branding={resolveBranding(settings)}
        >
            {children}
        </AdminShell>
    );
}
