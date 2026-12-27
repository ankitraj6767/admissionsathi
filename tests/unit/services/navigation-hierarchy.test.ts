import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ menus: vi.fn(), findMenu: vi.fn(), findItem: vi.fn(), hasChildren: vi.fn(), save: vi.fn(), remove: vi.fn() }));
vi.mock('@/db/repositories/site.repository', () => ({
    listPublicMenuItems: mock.menus, findNavigationMenuByKey: mock.findMenu,
    findNavigationItemById: mock.findItem, hasNavigationChildren: mock.hasChildren,
    upsertNavigationItem: mock.save, deleteNavigationItem: mock.remove,
}));
import { readPublicMenus, saveNavigationItem, removeNavigationItem, type SaveNavigationItemInput } from '@/services/navigation.service';
const root = '507f1f77bcf86cd799439011', child = '507f1f77bcf86cd799439012', other = '507f1f77bcf86cd799439013';
const menuId = '507f1f77bcf86cd799439014', otherMenu = '507f1f77bcf86cd799439015';
const input: SaveNavigationItemInput = {
    menuKey: 'header', label: 'Fixture', url: '/colleges', itemType: 'link', hasNewBadge: false,
    isFeatured: false, openInNewTab: false, visibility: 'public', displayOrder: 1, status: 'active', actorId: 'staff',
};
const item = (id: string, parent: string | null = null, extra: Record<string, unknown> = {}) => ({
    _id: id, parent, menu: menuId, menuKey: 'header', label: id, url: '/colleges', visibility: 'public', ...extra,
});
beforeEach(() => {
    vi.resetAllMocks();
    mock.findMenu.mockResolvedValue({ _id: menuId });
    mock.save.mockResolvedValue('new');
    mock.hasChildren.mockResolvedValue(false);
});
describe('CMS navigation hierarchy integrity', () => {
    it('rejects invalid or self IDs before any DB read', async () => {
        for (const patch of [{ id: 'bad' }, { parentId: 'bad' }, { id: root, parentId: root.toUpperCase() }]) {
            await expect(saveNavigationItem({ ...input, ...patch })).rejects.toThrow();
        }
        expect(mock.findMenu).not.toHaveBeenCalled();
        expect(mock.save).not.toHaveBeenCalled();
    });
    it('denies nonexistent and cross-menu edit targets and invalid parent roots without writing', async () => {
        mock.findItem.mockResolvedValueOnce(null);
        await expect(saveNavigationItem({ ...input, id: root })).rejects.toThrow('not found');
        mock.findItem.mockResolvedValueOnce(item(root, null, { menu: otherMenu }));
        await expect(saveNavigationItem({ ...input, id: root })).rejects.toThrow('existing menu');
        for (const badParent of [null, item(other, null, { menu: otherMenu }), item(other, root), item(other, null, { menuKey: 'footer' })]) {
            mock.findItem.mockResolvedValueOnce(badParent);
            await expect(saveNavigationItem({ ...input, parentId: other })).rejects.toThrow('top-level parent');
        }
        expect(mock.save).not.toHaveBeenCalled();
    });
    it('does not reparent a root with children, but preserves valid child creation and exact edit target snapshot', async () => {
        mock.findItem.mockResolvedValueOnce(item(root)).mockResolvedValueOnce(item(other));
        mock.hasChildren.mockResolvedValueOnce(true);
        await expect(saveNavigationItem({ ...input, id: root, parentId: other })).rejects.toThrow('Move this item');
        expect(mock.save).not.toHaveBeenCalled();
        mock.findItem.mockResolvedValueOnce(item(root));
        await saveNavigationItem({ ...input, parentId: root });
        expect(mock.save).toHaveBeenCalledWith(undefined, expect.objectContaining({ parent: root, menu: menuId }));
        const existing = item(child, root, { updatedAt: new Date('2026-01-01') });
        mock.findItem.mockResolvedValueOnce(existing).mockResolvedValueOnce(item(other));
        await saveNavigationItem({ ...input, id: child, parentId: other });
        expect(mock.save).toHaveBeenLastCalledWith(child, expect.objectContaining({ parent: other }), existing);
    });
    it('never cascades destructive deletion; refuses any parent and scopes only an exact reviewed leaf', async () => {
        mock.findItem.mockResolvedValueOnce(item(root));
        mock.hasChildren.mockResolvedValueOnce(true);
        await expect(removeNavigationItem(root)).rejects.toThrow('child links');
        expect(mock.remove).not.toHaveBeenCalled();
        const leaf = item(child, root);
        mock.findItem.mockResolvedValueOnce(leaf);
        await expect(removeNavigationItem(child)).resolves.toEqual({ menuKey: 'header', label: child });
        expect(mock.remove).toHaveBeenCalledExactlyOnceWith(child, leaf);
    });
    it('only renders true roots and direct same-menu children, never promotes hidden/missing/cyclic/deep branches', async () => {
        mock.menus.mockResolvedValue({
            header: [item(root), item(child, root), item(other, child), item('hidden-orphan', 'hidden-root'), item('self', 'self'),
                item('cycle-a', 'cycle-b'), item('cycle-b', 'cycle-a'), item('cross', root, { menu: otherMenu })],
            footer: [], legal: [], configuredStudentTools: [], configuredMenus: [{ _id: 'header' }],
        });
        const menus = await readPublicMenus();
        expect(menus.header.map(node => node.id)).toEqual([root]);
        expect(menus.header[0].children.map(node => node.id)).toEqual([child]);
        expect(menus.header[0].children[0].children).toEqual([]);
        expect(menus.configuredMenus).toEqual(['header']);
        expect(JSON.stringify(menus)).not.toMatch(/hidden-orphan|self|cycle-a|cycle-b|cross/);
    });
});
