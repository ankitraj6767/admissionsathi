import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionActor } from '@/lib/auth/rbac';

const session = vi.hoisted(() => ({ actor: null as SessionActor | null }));
vi.mock('@/lib/auth/session', async () => {
    const { AuthenticationError, AuthorizationError, can } = await import('@/lib/auth/rbac');
    return {
        requirePermission: async (permission: Parameters<typeof can>[1]) => {
            if (!session.actor) throw new AuthenticationError();
            if (!can(session.actor, permission)) throw new AuthorizationError();
            return session.actor;
        },
    };
});
vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'x-forwarded-for': '203.0.113.30', 'user-agent': 'vitest' }) }));
vi.mock('next/cache', () => ({
    revalidatePath: () => undefined,
    updateTag: () => undefined,
    unstable_cache: <T>(fn: T) => fn,
}));

import { bulkStatusAction, createResourceAction, deleteResourceAction, restoreResourceAction, searchReferenceAction, updateResourceAction } from '@/actions/admin/crud.actions';
import { College } from '@/db/models/college.model';
import { Article } from '@/db/models/content.model';
import { City, State } from '@/db/models/geo.model';
import { User } from '@/db/models/user.model';
import { resolvePermissions } from '@/lib/auth/rbac';
import { modelFor } from '@/services/admin/crud.service';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { setAdminDocValues } from '@/db/repositories/admin.repository';

function actorFor(role: string, denied: string[] = [], extras: string[] = []): SessionActor {
    return {
        id: String(new Types.ObjectId()),
        name: 'Test ' + role,
        email: role + '@example.invalid',
        roles: [role],
        permissions: resolvePermissions([role], extras, denied),
    };
}

const admin = actorFor('admin');
const superAdmin = actorFor('super_admin');
const editor = actorFor('content_editor');
const publisher = actorFor('content_manager');
const collegeEditor = actorFor('college_manager', ['college.publish']);

function articleValues(status = 'draft') {
    return { title: 'Admission article', slug: 'admission-article', category: 'Admission', contentHtml: '<p>Editorial text</p>', status };
}

function userValues(overrides: Record<string, unknown> = {}) {
    return { name: 'Ordinary student', email: 'student@example.invalid', status: 'active', ...overrides };
}

describe('server-side publication and account security', () => {
    beforeEach(() => { session.actor = admin; });

    it('lets a content editor create a draft but refuses direct publish, schedule and bulk publication', async () => {
        session.actor = editor;
        for (const status of ['published', 'scheduled']) {
            expect(await createResourceAction('articles', articleValues(status))).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        }
        expect(await Article.countDocuments({})).toBe(0);
        const draft = await createResourceAction('articles', articleValues());
        expect(draft.ok).toBe(true);
        if (!draft.ok) throw new Error(draft.error);
        const id = draft.data.id;
        expect(await updateResourceAction('articles', id, articleValues('published'))).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect(await bulkStatusAction('articles', { ids: [id], status: 'scheduled' })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect((await Article.findById(id).lean())?.status).toBe('draft');
        expect(await updateResourceAction('articles', id, { ...articleValues(), contentHtml: '<p>Draft revision</p>' })).toMatchObject({ ok: true });

        session.actor = publisher;
        expect(await updateResourceAction('articles', id, articleValues('published'))).toMatchObject({ ok: true });
        session.actor = editor;
        expect(await updateResourceAction('articles', id, { ...articleValues('published'), contentHtml: '<p>Unapproved change</p>' })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect(await bulkStatusAction('articles', { ids: [id], status: 'draft' })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect((await Article.findById(id).lean())?.contentHtml).not.toContain('Unapproved');
        expect((await Article.findById(id).lean())?.status).toBe('published');
    });

    it('protects verified college flags and rejects publisher-free changes to published records', async () => {
        const state = await State.create({ name: 'Delhi', slug: 'delhi', code: 'DL', status: 'active' });
        const city = await City.create({ name: 'New Delhi', slug: 'new-delhi', state: state._id, stateName: state.name, status: 'active' });
        const values = { name: 'Example Institute', slug: 'example-institute', state: String(state._id), city: String(city._id), ownership: 'Private', status: 'draft' };
        session.actor = collegeEditor;
        expect(await createResourceAction('colleges', { ...values, isVerified: true })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect(await createResourceAction('colleges', { ...values, status: 'published' })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        const draft = await createResourceAction('colleges', values);
        expect(draft.ok).toBe(true);
        if (!draft.ok) throw new Error(draft.error);
        expect(await updateResourceAction('colleges', draft.data.id, { ...values, isVerified: true })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect(await bulkStatusAction('colleges', { ids: [draft.data.id], status: 'published' })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect((await College.findById(draft.data.id).lean())?.isVerified).toBe(false);
        session.actor = superAdmin;
        expect(await updateResourceAction('colleges', draft.data.id, { ...values, status: 'published' })).toMatchObject({ ok: true });
    });

    it('prevents user managers from granting super-admin roles or arbitrary permissions while preserving ordinary management', async () => {
        const student = await User.create(userValues({ roles: ['student'] }));
        const id = String(student._id);
        expect(await createResourceAction('users', userValues({ email: 'bad@example.invalid', roles: ['super_admin'] }))).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect(await updateResourceAction('users', id, userValues({ roles: ['super_admin'] }))).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect(await updateResourceAction('users', id, userValues({ extraPermissions: ['roles.manage'] }))).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect(await updateResourceAction('users', id, userValues({ deniedPermissions: ['college.read'] }))).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect((await User.findById(id).lean())?.roles).toEqual(['student']);
        expect(await updateResourceAction('users', id, userValues({ name: 'Updated student' }))).toMatchObject({ ok: true });
        expect((await User.findById(id).lean())?.roles).toEqual(['student']);
        const created = await createResourceAction('users', userValues({ email: 'new@example.invalid' }));
        expect(created.ok).toBe(true);
        if (created.ok) expect((await User.findById(created.data.id).lean())?.roles).toEqual(['student']);

        session.actor = superAdmin;
        expect(await updateResourceAction('users', id, userValues({ roles: ['content_editor'] }))).toMatchObject({ ok: true });
        expect((await User.findById(id).lean())?.roles).toEqual(['content_editor']);
    });

    it('protects privileged identities and refuses suspension, delete and restore of super-admin accounts', async () => {
        const owner = await User.create(userValues({ email: 'owner@example.invalid', roles: ['super_admin'] }));
        const peer = await User.create(userValues({ email: 'staff@example.invalid', roles: ['content_manager'] }));
        const ownerId = String(owner._id);
        expect(await updateResourceAction('users', ownerId, userValues({ email: 'hijack@example.invalid', roles: ['super_admin'] }))).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect(await updateResourceAction('users', String(peer._id), userValues({ email: 'hijack@example.invalid' }))).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect(await deleteResourceAction('users', ownerId)).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect(await restoreResourceAction('users', ownerId)).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect(await bulkStatusAction('users', { ids: [ownerId, String(peer._id)], status: 'suspended' })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect((await User.findById(ownerId).lean())?.status).toBe('active');
        expect((await User.findById(peer._id).lean())?.email).toBe('staff@example.invalid');
        expect((await User.findById(peer._id).lean())?.status).toBe('active');
        expect(await bulkStatusAction('users', { ids: [String(peer._id)], status: 'arbitrary' })).toMatchObject({ ok: false, code: 'CONFLICT' });
    });

    it('does not allow a new protected state to be overwritten through a stale authorised snapshot', async () => {
        const draft = await Article.create(articleValues());
        const snapshot = draft.updatedAt;
        await Article.updateOne({ _id: draft._id }, { $set: { status: 'published', updatedAt: new Date(snapshot.getTime() + 1000) } }, { timestamps: false }).exec();
        const matched = await setAdminDocValues(modelFor(ADMIN_RESOURCES.articles), String(draft.id), { contentHtml: '<p>Stale change</p>' }, { guard: { updatedAt: snapshot } });
        expect(matched).toBe(false);
        expect((await Article.findById(draft.id).lean())?.contentHtml).not.toContain('Stale change');
    });

    it('allows only declared picker labels, never arbitrary sensitive nested fields', async () => {
        expect(await searchReferenceAction('User', 'passwordHash', 'ghost')).toMatchObject({ ok: false, code: 'NOT_FOUND' });
        expect(await searchReferenceAction('College', 'contact.email', 'ghost')).toMatchObject({ ok: false, code: 'NOT_FOUND' });
        expect(await searchReferenceAction('College', 'name', '')).toMatchObject({ ok: true, data: { options: [] } });
        expect(await searchReferenceAction('College', 'name', 'a'.repeat(101))).toMatchObject({ ok: false, code: 'VALIDATION' });
    });
});
