import { DashboardLoadingPanel } from '@/components/dashboard/dashboard-loading-panel';

// Content-column fallback; the authenticated parent layout stays mounted.
export default function DashboardProfileLoading() {
    return <DashboardLoadingPanel label="your profile settings" kind="profile" />;
}
