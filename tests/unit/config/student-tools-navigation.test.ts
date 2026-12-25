import { describe, expect, it } from 'vitest';
import { FALLBACK_MENUS } from '@/config/navigation-fallback';
import { studentToolNavigation, STUDENT_TOOL_LINKS } from '@/config/student-tools-navigation';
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
