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
    const { settings, header: headerMenu } = await getPublicLayout();
    const phone = readString(settings, 'contact.phone', '');
    const branding = resolveBranding(settings);

    return (
        <header data-public-site-header className="sticky top-0 z-50">
            <UtilityBar settings={settings} />

            <HeaderShell>
                <AuthSessionProvider>
                    <HeaderNavigation menuJson={headerMenu} phone={phone} branding={branding} />
                </AuthSessionProvider>
            </HeaderShell>
        </header>
    );
}
