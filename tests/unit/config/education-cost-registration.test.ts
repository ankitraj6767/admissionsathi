import { describe, expect, it } from 'vitest';
import { STUDENT_TOOL_LINKS, studentToolUrlPattern } from '@/config/student-tools-navigation';
import { getStaticSitemapEntries } from '@/config/sitemap';
import { RESERVED_PAGE_SLUGS } from '@/db/models/site.model';
import { assistantInlineHref, isPublicAssistantPath } from '@/lib/assistant-citation-safety';

const route = '/education-cost-planner';

describe('manual cost planner public route discovery', () => {
    it('registers one CMS-respecting navigation route and a single safe sitemap/reserved slug', () => {
        expect(STUDENT_TOOL_LINKS.filter(tool => tool.url === route)).toEqual([expect.objectContaining({ headerParent: '/education-loans', footerParent: '/education-loans' })]);
        expect(studentToolUrlPattern().test(route)).toBe(true);
        expect(studentToolUrlPattern().test(route + '/?x=1')).toBe(true);
        expect(studentToolUrlPattern().test(route + '/private')).toBe(false);
        expect(RESERVED_PAGE_SLUGS).toContain('education-cost-planner');
        expect(getStaticSitemapEntries().filter(row => row.url === route)).toHaveLength(1);
    });
    it('accepts only exact query-free public tool citation if actually sourced', () => {
        expect(isPublicAssistantPath(route)).toBe(true);
        expect(isPublicAssistantPath(route + '?amount=private-value')).toBe(false);
        expect(isPublicAssistantPath(route + '#private')).toBe(false);
        expect(assistantInlineHref(route, [])).toBeNull();
        expect(assistantInlineHref(route, [{ url: route, label: 'Education cost planner' }])).toBe(route);
    });
});
