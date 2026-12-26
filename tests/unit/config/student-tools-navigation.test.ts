import { describe, expect, it } from 'vitest';
import { publicFooterColumns } from '@/components/layout/navigation-presentation';
import { FALLBACK_MENUS } from '@/config/navigation-fallback';
import { studentToolNavigation, studentToolUrlPattern, STUDENT_TOOL_LINKS } from '@/config/student-tools-navigation';
import type { NavNode } from '@/types/navigation';
import { HISTORICAL_RANK_GUIDES } from '@/config/historical-rank-guides';

const paths = STUDENT_TOOL_LINKS.map(tool => tool.url as string);
function legacy(nodes: NavNode[]): NavNode[] {
    return nodes.filter(node => !paths.includes(node.url)).map(node => ({ ...node, children: legacy(node.children) }));
}
function allLinks(nodes: NavNode[]): string[] {
    return nodes.flatMap(node => [node.url, ...allLinks(node.children)]);
}

const historicalPaths = new Set(HISTORICAL_RANK_GUIDES.map(guide => guide.href));

describe('student-tool navigation bootstrapping', () => {
    it.each(['header', 'footer'] as const)('adds appropriate student tools to old %s navigation without mutating the CMS menu', (area) => {
        const old = legacy(FALLBACK_MENUS[area]);
        const next = studentToolNavigation(old, area);
        const expected = area === 'footer' ? paths.filter(path => !historicalPaths.has(path)) : paths;
        expect(allLinks(next).filter(path => paths.includes(path)).sort()).toEqual([...expected].sort());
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
        if (area === 'header') expect(allLinks(next)).toContain('/maharashtra-cap-cutoffs');
        else {
            expect(allLinks(next)).not.toContain('/maharashtra-cap-cutoffs');
            expect(allLinks(next)).toContain('/historical-admission-ranks');
        }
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

describe('compact source hub footer', () => {
    it('keeps individual source shortcuts when the hub is intentionally disabled', () => {
        const old = legacy(FALLBACK_MENUS.footer);
        const next = studentToolNavigation(old, 'footer', ['/historical-admission-ranks']);
        expect(allLinks(next)).not.toContain('/historical-admission-ranks');
        expect(allLinks(next)).toContain('/maharashtra-cap-cutoffs');
        expect(allLinks(next)).toContain('/ap-eapcet-cutoffs');
    });
    it('does not remove an explicitly configured individual guide when the hub exists', () => {
        const old = legacy(FALLBACK_MENUS.footer);
        const parent = old.find(node=>node.url==='/predictors')!;
        const custom:NavNode = {...parent.children[0],id:'kept-manual-guide',label:'Our custom cutoff guide',url:'/josaa-cutoffs',children:[]};
        const input=old.map(node=>node===parent?{...node,children:[...node.children,custom]}:node);
        const next=studentToolNavigation(input,'footer',['/josaa-cutoffs']);
        expect(allLinks(next)).toContain('/historical-admission-ranks');
        expect(allLinks(next)).toContain('/josaa-cutoffs');
        expect(next.flatMap(node=>node.children).find(node=>node.id===custom.id)).toEqual(custom);
        expect(allLinks(next)).not.toContain('/wbjee-historical-ranks');
    });
});

describe('new reviewed source routes remain hub-accessible', () => {
    it('keeps new source links on header and hub without duplicating compact footer', () => {
        const header=allLinks(studentToolNavigation(legacy(FALLBACK_MENUS.header),'header'));
        const footer=allLinks(studentToolNavigation(legacy(FALLBACK_MENUS.footer),'footer'));
        const disabledHub=allLinks(studentToolNavigation(legacy(FALLBACK_MENUS.footer),'footer',['/historical-admission-ranks']));
        for(const path of ['/josaa-nit-historical-ranks', '/josaa-iiit-gfti-historical-ranks', '/nift-pg-historical-ranks']) {
            expect(header).toContain(path);expect(historicalPaths.has(path)).toBe(true);
            expect(footer).not.toContain(path);expect(disabledHub).toContain(path);
        }
    });
});

describe('new reviewed source routes remain hub-accessible', () => {
    it('keeps new source links on header and hub without duplicating compact footer', () => {
        const header=allLinks(studentToolNavigation(legacy(FALLBACK_MENUS.header),'header'));
        const footer=allLinks(studentToolNavigation(legacy(FALLBACK_MENUS.footer),'footer'));
        const disabledHub=allLinks(studentToolNavigation(legacy(FALLBACK_MENUS.footer),'footer',['/historical-admission-ranks']));
        for(const path of ['/kerala-medical-historical-ranks', '/kerala-pg-medical-historical-ranks', '/kerala-pg-dental-historical-ranks', '/kerala-llm-historical-ranks', '/kerala-pg-nursing-historical-ranks', '/kerala-ayush-allied-historical-ranks', '/kerala-architecture-historical-ranks', '/kerala-pharmacy-historical-ranks', '/jenpas-ug-historical-ranks', '/jeca-mca-historical-ranks', '/wbjee-pharmacy-historical-ranks', '/anm-gnm-historical-ranks', '/jemscn-historical-ranks', '/jelet-lateral-entry-historical-ranks', '/tamil-nadu-mba-historical-ranks', '/tamil-nadu-mca-historical-ranks', '/tamil-nadu-mca-historical-marks', '/maharashtra-ug-management-historical-merit', '/maharashtra-bca-historical-merit', '/maharashtra-ug-management-state-historical-merit', '/maharashtra-bca-state-historical-merit']) {
            expect(header).toContain(path);expect(historicalPaths.has(path)).toBe(true);
            expect(footer).not.toContain(path);expect(disabledHub).toContain(path);
        }
    });
});
