import { describe, expect, it } from 'vitest';
import { getAdminResource } from '@/config/admin-resources';
import { reviewPublication, boundedPublicationPayload, publicationPublicRoute } from '@/services/admin/publication-preflight.service';
import type { SessionActor } from '@/lib/auth/rbac';

const actor: SessionActor = { id: 'a', name: 'Staff', email: '', roles: ['super_admin'], permissions: ['college.read', 'college.update', 'college.publish', 'article.read', 'news.manage', 'page.manage'] };
const college = getAdminResource('colleges')!;
describe('publication preflight', () => {
    it('distinguishes saved state from an unsaved schema preview and flags missing evidence', () => {
        const stored = { status: 'draft', slug: 'old-campus', name: 'Campus' };
        const saved = reviewPublication(college, actor, stored);
        const proposed = reviewPublication(college, actor, stored, { status: 'published', slug: 'bad/slug', name: 'Campus' });
        expect(saved).toMatchObject({ mode: 'saved', schemaChecked: false, storedStatus: 'draft', deployment: 'immutable' });
        expect(proposed).toMatchObject({ mode: 'unsaved', schemaChecked: true, storedStatus: 'draft', candidateStatus: 'published' });
        expect(proposed.findings).toEqual(expect.arrayContaining([
            expect.objectContaining({ field: 'slug', category: 'validation' }),
            expect.objectContaining({ field: 'dataSourceNote', category: 'review' }),
        ]));
        expect(stored.status).toBe('draft');
    });
    it('reports permissions without changing actual publication rules', () => {
        const editor = { ...actor, roles: ['content_editor'], permissions: ['college.read', 'college.update'] };
        expect(reviewPublication(college, editor, { status: 'draft' }).findings).toEqual(expect.arrayContaining([expect.objectContaining({ category: 'permission' })]));
    });
    it('checks unsafe news routes without returning the input', () => {
        const unsafe = 'javascript:alert("secret")';
        const news = reviewPublication(getAdminResource('news')!, actor, { status: 'draft', slug: 'update', internalUrl: unsafe });
        expect(news.deployment).toBe('news');
        expect(news.findings).toEqual(expect.arrayContaining([expect.objectContaining({ field: 'internalUrl', category: 'review' })]));
        expect(JSON.stringify(news)).not.toContain('secret');
    });
    it('bounds and allowlists exact configured input', () => {
        expect(boundedPublicationPayload(college, { name: 'Campus', token: 'secret' })).toEqual({ name: 'Campus' });
        expect(boundedPublicationPayload(college, { name: 'a'.repeat(1_000_001) })).toBeNull();
    });
    it('does not hyperlink unsafe or reserved public routes', () => {
        expect(publicationPublicRoute(college, { slug: 'campus' })).toBe('/colleges/campus');
        expect(publicationPublicRoute(college, { slug: '../admin' })).toBeUndefined();
        expect(publicationPublicRoute(getAdminResource('pages')!, { slug: 'admin' })).toBeUndefined();
    });
});
