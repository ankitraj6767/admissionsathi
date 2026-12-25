/** Header account links match the student dashboard's actual routes. */
export const HEADER_ACCOUNT_LINKS = [
    { label: 'My Dashboard', url: '/dashboard', icon: 'LayoutDashboard' },
    { label: 'Saved Colleges', url: '/dashboard/saved', icon: 'Bookmark' },
    { label: 'My Bookings', url: '/dashboard/bookings', icon: 'CalendarCheck' },
    { label: 'Predictor History', url: '/dashboard/predictions', icon: 'Target' },
    { label: 'Loan Calculations', url: '/dashboard/loans', icon: 'Calculator' },
    { label: 'Notifications', url: '/dashboard/notifications', icon: 'BellRing' },
    { label: 'Profile & Privacy', url: '/dashboard/profile', icon: 'Settings' },
] as const;
