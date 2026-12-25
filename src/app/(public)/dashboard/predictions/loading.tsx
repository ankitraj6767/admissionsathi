import { DashboardLoadingPanel } from '@/components/dashboard/dashboard-loading-panel';

// Content-column fallback; the authenticated parent layout stays mounted.
export default function DashboardPredictionsLoading() {
    return <DashboardLoadingPanel label="your predictor history" kind="rows" />;
}
