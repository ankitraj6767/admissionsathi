import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin/admin-shell';
import { requireStaffPage } from '@/lib/auth/session';
import { can } from '@/lib/auth/rbac';
import { getAdminBadgeCounts } from '@/services/admin/dashboard.service';
import { getSettings } from '@/services/settings.service';
import { DEFAULT_BRANDING, resolveBranding } from '@/lib/branding';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

/** Private routes do not need DB-backed SEO metadata before the live staff
 * guard, or on every navigation. The workspace logo/name still use configured
 * branding through the independently streamed UI below. */
export const metadata: Metadata = {
    title: { default: 'Admin workspace', template: '%s | Admin workspace' },
    robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
    const actor = await requireStaffPage();

    // The actor remains mandatory on the critical path. Counts and branding are
    // presentation enhancements, not authorization inputs. Stream only the
    // sanitized branding and permission-scoped numeric results, never settings
    // records or an actor promise, to the client.
    const badgeAccess = {
        leads: can(actor, 'lead.read'),
        reviews: can(actor, 'review.moderate'),
        articles: can(actor, 'article.read'),
    };
    const badges = Object.values(badgeAccess).some(Boolean)
        ? getAdminBadgeCounts(badgeAccess).catch(() => { logger.warn('admin.badges_unavailable'); return null; })
        : null;
    const branding = getSettings().then(resolveBranding).catch(() => {
        logger.warn('admin.branding_unavailable');
        return DEFAULT_BRANDING;
    });

    return (
        <AdminShell
            actor={{
                name: actor.name,
                roles: actor.roles,
                permissions: actor.permissions,
            }}
            badges={badges}
            branding={branding}
        >
            {children}
        </AdminShell>
    );
}
