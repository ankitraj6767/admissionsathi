import { DashboardLoadingPanel } from '@/components/dashboard/dashboard-loading-panel';

// Content-column fallback; the authenticated parent layout stays mounted.
export default function DashboardLoading() {
    return <DashboardLoadingPanel label="your dashboard" kind="overview" />;
}
