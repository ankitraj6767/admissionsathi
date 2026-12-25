import { describe, expect, it } from 'vitest';
import { publicFooterColumns } from '@/components/layout/navigation-presentation';
import { FALLBACK_MENUS } from '@/config/navigation-fallback';
import { studentToolNavigation, studentToolUrlPattern, STUDENT_TOOL_LINKS } from '@/config/student-tools-navigation';
import type { NavNode } from '@/types/navigation';

const paths = STUDENT_TOOL_LINKS.map(tool => tool.url as string);
function legacy(nodes: NavNode[]): NavNode[] {
    return nodes.filter(node => !paths.includes(node.url)).map(node => ({ ...node, children: legacy(node.children) }));
}
function allLinks(nodes: NavNode[]): string[] {
    return nodes.flatMap(node => [node.url, ...allLinks(node.children)]);
}

describe('student-tool navigation bootstrapping', () => {
    it.each(['header', 'footer'] as const)('adds all student tools to old %s navigation without mutating the CMS menu', (area) => {
        const old = legacy(FALLBACK_MENUS[area]);
        const next = studentToolNavigation(old, area);
        expect(allLinks(next).filter(path => paths.includes(path)).sort()).toEqual([...paths].sort());
        expect(allLinks(old).filter(path => paths.includes(path))).toEqual([]);
        expect(next.map(node => node.id)).toEqual(old.map(node => node.id));
    });

    it('does not duplicate or relabel a configured active tool', () => {
        const nodes = FALLBACK_MENUS.header.map(node => ({
            ...node,
            children: node.children.map(child => child.url === '/college-match' ? { ...child, label: 'My custom label' } : child),
        }));
        const next = studentToolNavigation(nodes, 'header', ['/college-match']);
        const match = next.flatMap(node => node.children).filter(node => node.url === '/college-match');
        expect(match).toHaveLength(1);
        expect(match[0]?.label).toBe('My custom label');
    });

    it('honors explicit disabled entries and custom menus without target groups', () => {
        const old = legacy(FALLBACK_MENUS.header);
        expect(allLinks(studentToolNavigation(old, 'header', ['/college-match']))).not.toContain('/college-match');
        expect(allLinks(studentToolNavigation(FALLBACK_MENUS.header, 'header', ['/college-match'], true))).not.toContain('/college-match');
        const custom = old.filter(node => node.url !== '/colleges');
        expect(allLinks(studentToolNavigation(custom, 'header'))).not.toContain('/college-match');
    });
});

describe('all canonical tool routes respect CMS decisions', () => {
    it('queries every canonical route including disabled suffix variants but not arbitrary descendants', () => {
        const pattern = studentToolUrlPattern();
        for (const path of paths) {
            expect(pattern.test(path)).toBe(true);
            expect(pattern.test(path + '/?view=1#top')).toBe(true);
            expect(pattern.test(path + '-other')).toBe(false);
            expect(pattern.test(path + '/unrelated')).toBe(false);
        }
    });

    it.each(['header', 'footer'] as const)('suppresses disabled newer tools and keeps custom active entries in %s', (area) => {
        const old = legacy(FALLBACK_MENUS[area]);
        const target = paths.find((path) => path === '/wbjee-historical-ranks')!;
        const parent = old.find((node) => node.url === '/predictors')!;
        const configured: NavNode = {
            ...parent.children[0], id: 'custom-wbjee', label: 'Custom ranks', url: target + '?year=2026',
            columnGroup: 'My editor group', children: [],
        };
        const edited = old.map((node) => node === parent ? { ...node, children: [...node.children, configured] } : node);
        const next = studentToolNavigation(edited, area, [target + '/?year=2026', '/mba-admission-policies/#top', '/institution-admission-notices']);
        expect(allLinks(next)).not.toContain('/mba-admission-policies');
        expect(allLinks(next)).not.toContain('/institution-admission-notices');
        expect(allLinks(next)).not.toContain(target);
        expect(next.flatMap((node) => node.children).find((node) => node.id === configured.id)).toEqual(configured);
        expect(allLinks(next)).toContain('/maharashtra-cap-cutoffs');
    });

    it('keeps nested public footer destinations and omits private or unsafe branches', () => {
        const menu = FALLBACK_MENUS.footer[0];
        const visible = { ...menu.children[0], id: 'visible', url: '/official-exam-resources' };
        const nested = { ...menu.children[0], id: 'nested', label: 'Official', url: '#', children: [visible] };
        const privateNode: NavNode = { ...nested, id: 'private', visibility: 'staff', children: [{ ...visible, id: 'hidden', url: '/admin' }] };
        const permission: NavNode = { ...visible, id: 'permission', requiredPermission: 'users:read', url: '/sensitive' };
        const columns = publicFooterColumns([{ ...menu, children: [nested, privateNode, permission] }]);
        expect(columns[0].children).toEqual([{ id: 'visible', label: visible.label, url: visible.url }]);
    });
});
