import { DashboardLoadingPanel } from '@/components/dashboard/dashboard-loading-panel';

// Content-column fallback; the authenticated parent layout stays mounted.
export default function DashboardSavedLoading() {
    return <DashboardLoadingPanel label="your saved items" kind="rows" />;
}
