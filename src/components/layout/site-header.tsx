import { headers } from 'next/headers';
import { hasSessionCookie } from '@/lib/auth/session-cookie';
import { HeaderShell } from './header-shell';
import { HeaderNavigation } from './header-navigation';
import { UtilityBar } from './utility-bar';
import { AuthSessionProvider } from '@/components/auth/session-provider';
import { getPublicLayout } from '@/services/public-layout.service';
import { readString } from '@/services/settings.service';
import { resolveBranding } from '@/lib/branding';

/**
 * Public site header.
 * Navigation, logo and contact details all come from MongoDB so the admin can
 * change them without a deploy.
 */
export async function SiteHeader() {
    const [{ settings, header: headerMenu }, requestHeaders] = await Promise.all([getPublicLayout(), headers()]);
    const phone = readString(settings, 'contact.phone', '');
    const branding = resolveBranding(settings);

    return (
        <header className="sticky top-0 z-50">
            <UtilityBar settings={settings} />

            <HeaderShell>
                <AuthSessionProvider hasSessionCookie={hasSessionCookie(requestHeaders.get('cookie'))}>
                    <HeaderNavigation menuJson={headerMenu} phone={phone} branding={branding} />
                </AuthSessionProvider>
            </HeaderShell>
        </header>
    );
}
