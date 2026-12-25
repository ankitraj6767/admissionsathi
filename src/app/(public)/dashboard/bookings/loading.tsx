import { DashboardLoadingPanel } from '@/components/dashboard/dashboard-loading-panel';

// Content-column fallback; the authenticated parent layout stays mounted.
export default function DashboardBookingsLoading() {
    return <DashboardLoadingPanel label="your counselling bookings" kind="rows" />;
}
