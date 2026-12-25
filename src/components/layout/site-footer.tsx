import { getPublicLayout } from '@/services/public-layout.service';
import { readBool, readString } from '@/services/settings.service';
import { resolveBranding } from '@/lib/branding';
import { newsletterCollectionAvailable } from '@/services/newsletter.service';
import { SiteFooterView } from './site-footer-view';

const socialKeys = ['facebook', 'instagram', 'youtube', 'linkedin', 'twitter', 'telegram'];

/** Full site footer — every column, link and contact detail comes from MongoDB. */
export async function SiteFooter() {
    const { settings, columns, legal, states, cities } = await getPublicLayout();

    const locationLink = ({ id, slug, name }: (typeof states)[number]) => ({ id, slug, name });

    return (
        <SiteFooterView
            branding={resolveBranding(settings)}
            columns={columns}
            legal={legal}
            states={states.slice(0, 12).map(locationLink)}
            cities={cities.slice(0, 12).map(locationLink)}
            about={readString(settings, 'site.footerAbout', '')}
            phone={readString(settings, 'contact.phone', '')}
            email={readString(settings, 'contact.email', '')}
            address={readString(settings, 'contact.address', '')}
            copyright={readString(settings, 'site.copyright', '')}
            dataNotice={readString(settings, 'legal.dataNotice', '')}
            newsletterEnabled={readBool(settings, 'features.newsletterEnabled', true)}
            newsletterAvailable={readBool(settings, 'features.newsletterEnabled', true) && await newsletterCollectionAvailable()}
            androidUrl={readString(settings, 'app.androidUrl', '')}
            iosUrl={readString(settings, 'app.iosUrl', '')}
            socialUrls={Object.fromEntries(socialKeys.map((key) => [
                'social.' + key, readString(settings, 'social.' + key, ''),
            ]))}
        />
    );
}
