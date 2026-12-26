import { matchesReviewedInstitutionIdentity, rankedSourceMarker } from './reviewed-institution-identity';
import { z } from 'zod';
import manifest from '../../data/verified/institution-media-references-1.json';
import cohort1 from '../../data/verified/nirf-2025-cohort.json';
import cohort2 from '../../data/verified/nirf-2025-cohort-2.json';

const identityRows = [...cohort1.institutions, ...cohort2.institutions.slice(0, 6)];
const text = (max: number) => z.string().min(1).max(max);
const sourceIdSchema = z.string().regex(/^IR-[A-Z]-[A-Z]+-\d+$/);
const sourcePhotoSchema = z.object({
    fileTitle: text(250),
    caption: text(220),
    author: text(220),
    license: z.enum(['CC BY 2.5', 'CC BY 3.0', 'CC BY 4.0', 'CC BY-SA 2.0', 'CC BY-SA 3.0', 'CC BY-SA 4.0', 'CC0', 'Public domain']),
    licenseUrl: z.string().url().nullable(),
    sourceUrl: z.string().url(),
    filePageId: z.number().int().positive(),
    sourceDateLabel: text(120).nullable(),
    previewSourceUrl: z.string().url(),
    preview: z.object({
        path: z.string().regex(/^\/media\/verified-campus\/ir-[a-z]-[a-z]+-\d+\.jpg$/),
        bytes: z.number().int().positive().max(500_000),
        sha256: z.string().regex(/^[a-f0-9]{64}$/),
        width: z.number().int().positive().max(1000),
        height: z.number().int().positive().max(1500),
    }).strict(),
}).strict();
const sourceMediaSchema = z.object({
    kind: z.enum(['photo-gallery', 'photo-document', 'video-tour', 'virtual-tour', 'photo-video-gallery', 'official-video-link']),
    title: text(220),
    sourceUrl: z.string().url(),
    sourceNote: text(500),
    issuerProofUrl: z.string().url().optional(),
}).strict();
const rowSchema = z.object({
    sourceId: sourceIdSchema,
    institutionName: text(220),
    city: text(100),
    state: text(100),
    ownership: text(40),
    officialWebsite: z.string().url(),
    rankingSource: z.string().url(),
    photoState: z.enum(['local-preview', 'not-available']),
    missingPhotoNote: text(300).optional(),
    photos: z.array(sourcePhotoSchema).max(1),
    media: z.array(sourceMediaSchema).min(1).max(4),
}).strict();
const basicSchema = z.object({
    schemaVersion: z.literal(1),
    retrievedOn: z.literal('2026-12-26'),
    scope: z.literal('source-reviewed campus photographs and official institution media references only; not evidence of current facilities or availability'),
    previewPolicy: z.literal('Wikimedia Commons source-generated 500-pixel JPEG thumbnails, locally stored unchanged; attribution and original file/license links accompany each photo. No institute-hosted image or video copied; official media opens externally.'),
    rows: z.array(rowSchema).length(30),
}).strict();

type MediaRow = z.infer<typeof rowSchema>;
export type InstitutionMediaReference = MediaRow;
export type InstitutionMediaPhoto = z.infer<typeof sourcePhotoSchema>;

function httpsUrl(value: string) {
    if (/[\\\u0000-\u001f\u007f]/.test(value)) return null;
    try {
        const u = new URL(value);
        return u.protocol === 'https:' && !u.username && !u.password && !u.port ? u : null;
    } catch { return null; }
}

function reviewedDomain(row: MediaRow) {
    // IIT Delhi's canonical homepage is on a named subdomain.
    if (row.sourceId === 'IR-E-I-1074') return 'iitd.ac.in';
    return httpsUrl(row.officialWebsite)?.hostname.replace(/^www\./, '');
}
const officialQueryExceptions = new Set([
    'https://www.pgimer.edu.in/PGIMER_PORTAL/PGIMERPORTAL/GlobalPages/JSP/PhotoGalleryView.jsp?counter=1&flag=5761',
    'https://www.iiml.ac.in/main-gallery-photo?n=21',
    'https://www.iimcal.ac.in/video-gallery?field_video_category_value=Campus+Tour',
]);

function officialUrl(value: string, row: MediaRow): boolean {
    const u = httpsUrl(value);
    const domain = reviewedDomain(row);
    return !!u && !!domain && (u.hostname === domain || u.hostname.endsWith('.' + domain))
        && (!u.search || officialQueryExceptions.has(value))
        && (!u.hash || /\.pdf$/i.test(u.pathname) && /^#page=\d{1,4}$/.test(u.hash));
}

function licenseLink(license: InstitutionMediaPhoto['license']) {
    if (license === 'Public domain') return null;
    if (license === 'CC0') return 'https://creativecommons.org/publicdomain/zero/1.0/';
    const version = license.split(' ').at(-1);
    return 'https://creativecommons.org/licenses/' + (license.startsWith('CC BY-SA') ? 'by-sa' : 'by') + '/' + version + '/';
}

function validPhoto(p: InstitutionMediaPhoto, row: MediaRow): boolean {
    const source = httpsUrl(p.sourceUrl);
    const thumb = httpsUrl(p.previewSourceUrl);
    const fileName = p.fileTitle.replace(/^File:/, '').replace(/ /g, '_');
    if (!p.fileTitle.startsWith('File:') || !srcJpegName(fileName)
        || !source || source.hostname !== 'commons.wikimedia.org' || !!source.search || !!source.hash
        || !thumb || thumb.hostname !== 'thumb.wikimedia.org' || !!thumb.search || !!thumb.hash
        || !thumb.pathname.startsWith('/wikipedia/commons/thumb/')
        || p.licenseUrl !== licenseLink(p.license)
        || p.preview.path !== '/media/verified-campus/' + row.sourceId.toLowerCase() + '.jpg'
        || p.preview.width !== 500
        || /^(?:unknown|own work|anonymous)$/i.test(p.author)) return false;
    try {
        return decodeURIComponent(source.pathname) === '/wiki/File:' + fileName
            && decodeURIComponent(thumb.pathname).endsWith('/500px-' + fileName);
    } catch { return false; }
}

function srcJpegName(name: string) {
    return /\.jpe?g$/i.test(name) && !/[\\/\u0000-\u001f\u007f]/.test(name);
}

function validVideoLink(url: string) {
    return /^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/.test(url);
}

const schema = basicSchema.superRefine((data, ctx) => {
    const ids = new Set<string>();
    const sources = new Set<string>();
    const assets = new Set<string>();
    for (const row of data.rows) {
        const issue = (message: string) => ctx.addIssue({ code: 'custom', message });
        const identity = identityRows.find(r => r.sourceId === row.sourceId);
        const expected = rowSchema.safeParse(manifest.rows.find(r => r.sourceId === row.sourceId));
        if (!identity || identity.name !== row.institutionName || identity.city !== row.city || identity.state !== row.state
            || identity.ownership !== row.ownership || identity.website !== row.officialWebsite || identity.rankingSource !== row.rankingSource) {
            issue('Unreviewed institution identity');
        }
        if (!expected.success || JSON.stringify(expected.data) !== JSON.stringify(row)) issue('Unreviewed media reference');
        if (ids.has(row.sourceId)) issue('Duplicate institution');
        ids.add(row.sourceId);
        if (row.photoState === 'local-preview' && (row.photos.length !== 1 || row.missingPhotoNote)
            || row.photoState === 'not-available' && (row.photos.length !== 0 || !row.missingPhotoNote)) issue('Inconsistent photo availability');
        for (const photo of row.photos) {
            if (!validPhoto(photo, row) || sources.has(photo.sourceUrl) || assets.has(photo.preview.path)) issue('Invalid or duplicate licensed campus photograph');
            sources.add(photo.sourceUrl);
            assets.add(photo.preview.path);
        }
        const mediaSources = new Set<string>();
        for (const link of row.media) {
            if (mediaSources.has(link.sourceUrl)) issue('Duplicate media source');
            mediaSources.add(link.sourceUrl);
            if (link.kind === 'official-video-link') {
                // Only manually reviewed exact video URLs linked from the institution's
                // own already-listed source page. Never call or embed the provider.
                if (!validVideoLink(link.sourceUrl) || !link.issuerProofUrl || !officialUrl(link.issuerProofUrl, row)
                    || !row.media.some(other => other.kind !== 'official-video-link' && other.sourceUrl === link.issuerProofUrl)) issue('Unproved public video reference');
            } else if (link.issuerProofUrl || !officialUrl(link.sourceUrl, row)) issue('Unapproved institution source');
        }
    }
});

export function validateInstitutionMediaReferences(input: unknown) {
    return schema.parse(input);
}
const reviewed = schema.safeParse(manifest);
export const institutionMediaReviewedOn = reviewed.success ? reviewed.data.retrievedOn : null;

type CollegeIdentity = {
    _id: unknown;
    name: string;
    cityName?: string | null;
    stateName?: string | null;
    ownership?: string | null;
    status?: string;
    isDeleted?: boolean;
    contact?: { website?: string | null } | null;
    dataSourceNote?: string | null;
};

function sameWebsite(a: string | null | undefined, b: string) {
    if (!a) return false;
    const x = httpsUrl(a), y = httpsUrl(b);
    return !!x && !!y && !x.hash && !y.hash
        && x.hostname.replace(/^www\./, '') === y.hostname.replace(/^www\./, '')
        && x.pathname.replace(/\/$/, '') === y.pathname.replace(/\/$/, '')
        && x.search === y.search;
}

/** Source-only references never write or replace administrator-provided media.
 * Require exact reviewed NIRF identity, provenance and published profile. */
export function getInstitutionMediaReferences(college: CollegeIdentity): MediaRow | null {
    if (!reviewed.success || !college._id || college.status !== 'published' || college.isDeleted !== false
        || typeof college.dataSourceNote !== 'string' || /demonstration data|illustrative samples?|synthetic data|development sample|demo data/i.test(college.dataSourceNote)) return null;
    const note = college.dataSourceNote;
    const matches = reviewed.data.rows.filter(row => {
        if (row.sourceId==='IR-D-C-45654'&&college.name!==row.institutionName) {
            return matchesReviewedInstitutionIdentity(college,{sourceId:row.sourceId,name:row.institutionName,city:row.city,state:row.state,website:row.officialWebsite,ownership:row.ownership},rankedSourceMarker(row.sourceId,row.rankingSource));
        }
        if (college.name !== row.institutionName || college.cityName !== row.city || college.stateName !== row.state
            || college.ownership !== row.ownership || !sameWebsite(college.contact?.website, row.officialWebsite)) return false;
        return [': ', ', '].some(delimiter => {
            const marker = '(' + row.sourceId + ')' + delimiter + row.rankingSource;
            const start = note.indexOf(marker);
            return start >= 0 && /^(?:$|\s|[.;](?:\s|$))/.test(note.slice(start + marker.length));
        });
    });
    return matches.length === 1 ? matches[0]! : null;
}
