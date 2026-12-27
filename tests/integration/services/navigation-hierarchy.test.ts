import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { NavigationItem, NavigationMenu } from '@/db/models/site.model';
import { findNavigationItemById, upsertNavigationItem } from '@/db/repositories/site.repository';
import { readPublicMenus, saveNavigationItem, removeNavigationItem, type SaveNavigationItemInput } from '@/services/navigation.service';

const actorId = String(new Types.ObjectId());
const template: SaveNavigationItemInput = { menuKey: 'header', label: 'Fixture', url: '/colleges', itemType: 'link',
    hasNewBadge: false, isFeatured: false, openInNewTab: false, visibility: 'public', displayOrder: 1, status: 'active', actorId };
describe('navigation hierarchy with disposable Mongo', () => {
    it('retains active valid two-level menus and refuses self/cross-menu/missing/deep reparent without mutation', async () => {
        const header = await NavigationMenu.create({ key: 'header', name: 'Header', location: 'header', status: 'active' });
        const footer = await NavigationMenu.create({ key: 'footer', name: 'Footer', location: 'footer', status: 'active' });
        const root = (await saveNavigationItem({ ...template, label: 'Root', itemType: 'dropdown' }))!.id;
        const child = (await saveNavigationItem({ ...template, label: 'Child', parentId: root }))!.id;
        const sibling = (await saveNavigationItem({ ...template, label: 'Sibling root' }))!.id;
        const foreign = (await saveNavigationItem({ ...template, menuKey: 'footer', label: 'Foreign' }))!.id;
        const before = await NavigationItem.findById(root).lean();
        for (const patch of [{ id: root, parentId: root }, { id: root, parentId: sibling }, { id: child, parentId: foreign },
            { id: child, parentId: String(new Types.ObjectId()) }, { parentId: child }, { id: foreign, menuKey: 'header' }]) {
            await expect(saveNavigationItem({ ...template, ...patch })).rejects.toThrow();
        }
        expect(await NavigationItem.findById(root).lean()).toEqual(before);
        expect(await NavigationItem.countDocuments()).toBe(4);
        const menus = await readPublicMenus();
        expect(menus.header.find(node => node.id === root)?.children.map(node => node.id)).toEqual([child]);
        expect(menus.footer.map(node => node.id)).toEqual([foreign]);
        expect(menus.configuredMenus.sort()).toEqual(['footer', 'header']);
        expect(String(header._id)).not.toBe(String(footer._id));
        // Existing direct child can move to another valid top-level item.
        await saveNavigationItem({ ...template, id: child, parentId: sibling });
        expect((await readPublicMenus()).header.find(node => node.id === sibling)?.children.map(node => node.id)).toEqual([child]);
        // CAS protects edits to the exact row if it changed since server read.
        const old = (await findNavigationItemById(child))!;
        await NavigationItem.collection.updateOne({ _id: new Types.ObjectId(child) }, { $set: { updatedAt: new Date(Date.now() + 100_000), label: 'Other editor' } });
        await expect(upsertNavigationItem(child, { label: 'Stale overwrite' }, old)).rejects.toMatchObject({ code: 'STALE' });
        expect((await NavigationItem.findById(child).lean())?.label).toBe('Other editor');
        await expect(removeNavigationItem(sibling)).rejects.toThrow('child links');
        expect(await NavigationItem.countDocuments()).toBe(4);
        await expect(removeNavigationItem(child)).resolves.toMatchObject({ menuKey: 'header' });
        expect(await NavigationItem.findById(child)).toBeNull();
        expect(await NavigationItem.countDocuments()).toBe(3);
    });
    it('inactive parent, legacy orphan/cycle/deeper branch never becomes a public top-level link; explicit empty remains configured', async () => {
        const menu = await NavigationMenu.create({ key: 'header', name: 'Header', location: 'header', status: 'active' });
        const hidden = new Types.ObjectId(), orphan = new Types.ObjectId(), aa = new Types.ObjectId(), bb = new Types.ObjectId();
        const row = (label: string, parent: Types.ObjectId | null, status = 'active', _id = new Types.ObjectId()) => ({
            _id, menu: menu._id, menuKey: 'header', parent, label, url: '/colleges', visibility: 'public', status, displayOrder: 1,
        });
        await NavigationItem.collection.insertMany([
            row('Disabled parent', null, 'inactive', hidden), row('Active hidden child', hidden),
            row('Orphan', orphan), row('Cycle A', bb, 'active', aa), row('Cycle B', aa, 'active', bb),
        ]);
        const menus = await readPublicMenus();
        expect(menus.header).toEqual([]);
        expect(menus.configuredMenus).toEqual(['header']);
        expect(await NavigationItem.countDocuments()).toBe(5); // no automatic repair/deletion
    });
});
