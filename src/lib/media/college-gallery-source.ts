import 'server-only';
import { COLLEGE_SEEDS } from '@/db/seeds/data/college.data';
import { buildCollegeMedia } from '@/db/seeds/data/college-media.data';
import { slugify } from '@/lib/utils';
import type { CollegeDoc } from '@/db/models/college.model';
import { publicGalleryTile, publicGalleryTour, publicMediaUrl, type GalleryTile } from './public-gallery-media';

/** Match only the deterministic stock images/videos actually attached by the
 * demo seeder to this exact college slug. Admin-managed media references and
 * other images from the same stock/provider host remain editable and visible.
 */
function seedMedia(college: Pick<CollegeDoc, 'slug' | 'cityName'>) {
    const seed = COLLEGE_SEEDS.find((entry) => slugify(`${entry.name} ${entry.citySlug}`) === college.slug);
    return seed ? buildCollegeMedia(seed, college.slug, college.cityName) : null;
}

export function collegeProfileImage(college: Pick<CollegeDoc, 'slug' | 'cityName' | 'banner' | 'logo'>, kind: 'banner' | 'logo'): string | null {
    const image = college[kind];
    if (!image?.url) return null;
    const original = seedMedia(college)?.[kind];
    if (!image.mediaId && original && original.url === image.url) return null;
    return publicMediaUrl(image.url);
}

export function collegeGalleryMedia(college: Pick<CollegeDoc, 'slug' | 'cityName' | 'gallery' | 'videoUrl'>): {
    items: GalleryTile[]; withheld: number;
} {
    const original = seedMedia(college);
    const stock = new Set(original?.gallery.map((item) => item.url) ?? []);
    let withheld = 0;
    const ordered = (college.gallery ?? []).map((item, index) => ({ item, index }))
        .sort((a, b) => (a.item.displayOrder ?? a.index) - (b.item.displayOrder ?? b.index));
    const items: GalleryTile[] = [];
    for (const { item } of ordered) {
        if (!item.mediaId && stock.has(item.url)) { withheld++; continue; }
        const safe = publicGalleryTile({
            kind: item.kind === 'video' ? 'video' : 'image', url: item.url, alt: item.alt,
            caption: item.caption, width: item.width, height: item.height, thumbnailUrl: item.thumbnailUrl,
            embedUrl: item.embedUrl, videoProvider: item.videoProvider,
        });
        if (safe) items.push(safe);
        else withheld++;
    }
    if (college.videoUrl) {
        const tour = stock.has(college.videoUrl) ? null : publicGalleryTour(college.videoUrl);
        if (!tour) withheld++;
        else if (!items.some((item) => item.kind === 'video' && item.embedUrl === tour.embedUrl)) items.unshift(tour);
    }
    return { items, withheld };
}
