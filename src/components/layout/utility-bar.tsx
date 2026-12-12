import { UtilityBarView } from './utility-bar-view';
import { readBool, readString, type PublicSettings } from '@/services/settings.service';

/** Thin top utility bar: trust message, app links, email and phone. */
export function UtilityBar({ settings }: { settings: PublicSettings }) {
    const message = readString(settings, 'utility.message', '');
    const showApp = readBool(settings, 'utility.showDownloadApp', true);
    const androidUrl = readString(settings, 'app.androidUrl', '#');
    const iosUrl = readString(settings, 'app.iosUrl', '#');
    const email = readString(settings, 'contact.email', '');
    const phone = readString(settings, 'contact.phone', '');

    return (
        <UtilityBarView
            message={message}
            showApp={showApp}
            androidUrl={androidUrl}
            iosUrl={iosUrl}
            email={email}
            phone={phone}
        />
    );
}
