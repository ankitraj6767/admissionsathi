import 'server-only';
import { publicArtifactOrigin } from '@/lib/public-artifact-origin';

/** Explicit operator-verified deployment host. No SEO canonical, request
 * Host/forwarded headers, preview alias or capability-email origin fallback. */
export function configuredPublicExportOrigin(): string | null {
    return publicArtifactOrigin(process.env.PUBLIC_EXPORT_ORIGIN);
}
