import type { Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { siteConfig } from '@/config/site';
import { AnalyticsProvider } from '@/components/analytics/analytics-provider';
import { siteMetadata } from '@/lib/site-metadata';

// No durable route ISR: render pages on demand, keeping the explicit data cache.
export const revalidate = 0;

const inter = localFont({
    src: './fonts/inter-latin.woff2',
    display: 'swap',
    variable: '--font-inter',
    preload: true,
    weight: '100 900',
});

const manrope = localFont({
    src: './fonts/manrope-latin.woff2',
    display: 'swap',
    variable: '--font-manrope',
    weight: '200 800',
});

// Next also renders an internal global error page from the root. Its metadata
// must be immutable, including when the database is unavailable.
export const metadata = siteMetadata();

export const viewport: Viewport = {
    themeColor: siteConfig.themeColor,
    width: 'device-width',
    initialScale: 1,
    maximumScale: 5,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en-IN" className={`${inter.variable} ${manrope.variable}`} suppressHydrationWarning>
            <body className="min-h-dvh antialiased">
                <a
                    href="#main-content"
                    className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-navy focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
                >
                    Skip to main content
                </a>
                {children}
                <AnalyticsProvider />
            </body>
        </html>
    );
}
