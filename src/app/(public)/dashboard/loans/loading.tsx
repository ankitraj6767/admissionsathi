import { DashboardLoadingPanel } from '@/components/dashboard/dashboard-loading-panel';

// Content-column fallback; the authenticated parent layout stays mounted.
export default function DashboardLoansLoading() {
    return <DashboardLoadingPanel label="your saved loan calculations" kind="cards" />;
}
