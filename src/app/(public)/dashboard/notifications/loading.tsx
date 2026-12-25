import { DashboardLoadingPanel } from '@/components/dashboard/dashboard-loading-panel';

// Content-column fallback; the authenticated parent layout stays mounted.
export default function DashboardNotificationsLoading() {
    return <DashboardLoadingPanel label="your notifications" kind="rows" />;
}
