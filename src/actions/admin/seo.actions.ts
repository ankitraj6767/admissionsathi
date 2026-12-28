'use server';

import { revalidatePath } from 'next/cache';
import { getLinkHealthReport, LINK_HEALTH_CACHE_TAG } from '@/services/link-health.service';
import { requirePermission } from '@/lib/auth/session';
import { invalidateTag } from '@/lib/revalidate';
import { runAction, succeed } from '@/lib/action-helpers';
import type { ActionResult } from '@/types/common';

/**
 * Forces a fresh internal-link scan.
 *
 * Expire the advisory report and populate the same cache the SEO page reads.
 * Next may perform another read when it renders the refreshed report.
 */
export async function rescanLinkHealthAction(): Promise<
    ActionResult<{ broken: number; internalChecked: number }>
> {
    return runAction({ action: 'admin.seo.link_scan' }, async () => {
        await requirePermission('seo.manage');

        invalidateTag(LINK_HEALTH_CACHE_TAG);
        const report = await getLinkHealthReport();
        revalidatePath('/admin/seo');

        return succeed(
            { broken: report.brokenCount, internalChecked: report.internalChecked },
            `Checked ${report.internalChecked} stored internal links; ${report.brokenCount} link issues flagged.${report.truncated ? ' Scan coverage was limited.' : ''}`,
        );
    });
}
