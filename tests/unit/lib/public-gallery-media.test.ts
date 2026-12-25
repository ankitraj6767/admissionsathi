import { describe, expect, it } from 'vitest';
import { publicGalleryTile, publicGalleryTour, publicMediaUrl, publicImageMode, publicVideo } from '@/lib/media/public-gallery-media';
import { collegeGalleryMedia, collegeProfileImage } from '@/lib/media/college-gallery-source';
import { COLLEGE_SEEDS } from '@/db/seeds/data/college.data';
import { buildCollegeMedia } from '@/db/seeds/data/college-media.data';
import { slugify } from '@/lib/utils';
import type { CollegeDoc } from '@/db/models/college.model';

describe('public gallery media trust', () => {
    it('rejects unsafe and ambiguous local or remote schemes without fetching media', () => {
        for (const value of ['javascript:alert(1)', 'data:image/svg+xml,<svg/>', '//evil.example/image.jpg',
            '/\\evil.example/image.jpg', '/uploads/%2e%2e/image.jpg', '/uploads/%2Ffoo.jpg', 'https://user:pass@host.example/p.jpg',
            'https://host.example:444/p.jpg', 'http://host.example/p.jpg', 'https://host.example/page.html']) {
            expect(publicMediaUrl(value)).toBeNull();
        }
        expect(publicMediaUrl('/uploads/college/photo%20one.jpg')).toBe('/uploads/college/photo%20one.jpg');
        expect(publicMediaUrl('https://res.cloudinary.com/site/image.jpg?version=1')).toContain('?version=1');
    });

    it('derives provider players from the actual source rather than trusting an arbitrary stored iframe', () => {
        expect(publicGalleryTour('https://unknown.example/iframe')).toBeNull();
        expect(publicGalleryTour('https://www.youtube-nocookie.com/embed/invalid')).toBeNull();
        const normalized = publicGalleryTile({
            kind:'video', url:'https://youtu.be/dQw4w9WgXcQ', embedUrl:'https://evil.example/iframe', videoProvider:'vimeo',
            thumbnailUrl:'javascript:alert(1)',
        });
        expect(normalized).toMatchObject({
            videoProvider:'youtube', embedUrl:'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
            thumbnailUrl:'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
        });
        expect(publicVideo('https://studio.example.edu/campus.mp4?token=abc')).toMatchObject({provider:'file',embedUrl:'https://studio.example.edu/campus.mp4?token=abc'});
        expect(publicVideo('/uploads/tour.webm')).toMatchObject({provider:'file',embedUrl:'/uploads/tour.webm'});
    });

    it('preserves external source links without breaking Next image or browser CSP host constraints', () => {
        expect(publicImageMode('https://bucket.s3.amazonaws.com/campus.jpg')).toBe('optimized');
        expect(publicImageMode('https://i.ytimg.com/vi/id/hqdefault.jpg')).toBe('direct');
        expect(publicImageMode('https://college.example.edu/photos/campus.jpg')).toBe('source-only');
        expect(publicGalleryTile({kind:'image',url:'https://college.example.edu/campus.jpg'})?.url).toBe('https://college.example.edu/campus.jpg');
    });

    it('withholds deterministic seed stock media and monogram while preserving same-host curated images and attached media', () => {
        const seed = COLLEGE_SEEDS[0]!;
        const slug = slugify(`${seed.name} ${seed.citySlug}`);
        const original = buildCollegeMedia(seed, slug, 'Fixture City');
        const curated = { ...original.gallery[0]!, url:'https://images.unsplash.com/photo-curated?auto=format', caption:'Editor-supplied' };
        const linked = { ...original.gallery[1]!, mediaId:'fixture-media-id' };
        const college = { slug, cityName:'Fixture City', banner: original.banner, logo: original.logo,
            gallery:[...original.gallery, curated, linked], videoUrl:original.gallery.find((item)=>item.kind==='video')?.url } as unknown as CollegeDoc;
        const result = collegeGalleryMedia(college);
        expect(result.items.map((item)=>item.url)).toEqual([curated.url, linked.url]);
        expect(result.withheld).toBe(original.gallery.length + 1);
        expect(collegeProfileImage(college,'banner')).toBeNull();
        expect(collegeProfileImage(college,'logo')).toBeNull();
        expect(collegeProfileImage({...college,banner:{ url:curated.url, alt:'Current editor image' }},'banner')).toBe(curated.url);
        expect(collegeProfileImage({...college,banner:{ ...college.banner!, mediaId:'fixture' } as unknown as CollegeDoc['banner']},'banner')).toBe(original.banner.url);
    });
});
