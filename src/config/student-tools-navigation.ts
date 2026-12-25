import type { NavNode } from '@/types/navigation';

export const STUDENT_TOOL_LINKS = [
    { url: '/admission-planner', label: 'Admission planner', icon: 'CalendarDays', description: 'Plan applications and deadlines', headerParent: '/counselling', footerParent: '/predictors' },
    { url: '/college-match', label: 'Find my college match', icon: 'Target', description: 'Shortlist by your preferences', headerParent: '/colleges', footerParent: '/predictors' },
    { url: '/josaa-cutoffs', label: 'JoSAA historical cutoffs', icon: 'BarChart3', description: 'Explore official 2026 opening and closing ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/admission-calendar', label: 'Admission calendar', icon: 'CalendarDays', description: 'Official exam and scholarship dates', headerParent: '/exams', footerParent: '/exams' },
    { url: '/education-funding', label: 'Official funding resources', icon: 'Landmark', description: 'Scholarships, education loan portals and financial literacy', headerParent: '/education-loans', footerParent: '/education-loans' },
    { url: '/college-decision', label: 'College choice worksheet', icon: 'ClipboardList', description: 'Compare colleges using your own criteria', headerParent: '/colleges', footerParent: '/predictors' },
    { url: '/official-exam-resources', label: 'Official exam resources', icon: 'BookOpenCheck', description: 'Issuer-provided preparation links', headerParent: '/exams', footerParent: '/resources' },
    { url: '/career-explorer', label: 'Career explorer', icon: 'Compass', description: 'Explore study routes and career pathways', headerParent: '/counselling', footerParent: '/counselling' },
    { url: '/scholarship-finder', label: 'Scholarship finder', icon: 'Award', description: 'Explore reviewed government scholarship schemes', headerParent: '/education-loans', footerParent: '/education-loans' },
    { url: '/counselling-authorities', label: 'Official counselling authorities', icon: 'Landmark', description: 'Find the official national and state seat-allocation portals', headerParent: '/counselling', footerParent: '/counselling' },
    { url: '/institution-verification', label: 'Institution verification', icon: 'ShieldCheck', description: 'Check official recognition and accreditation authorities', headerParent: '/colleges', footerParent: '/colleges' },
    { url: '/neet-historical-ranks', label: 'NEET counselling source guide', icon: 'BookOpenCheck', description: 'Official MCC historical counselling records', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/maharashtra-cap-cutoffs', label: 'Maharashtra CAP historical cutoffs', icon: 'BarChart3', description: 'Official 2026 Stage I state merit evidence', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/wbjee-historical-ranks', label: 'WBJEE historical ranks', icon: 'BarChart3', description: 'Official 2026 opening and closing GMR evidence', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/institution-admission-notices', label: 'Official institution notices', icon: 'BookOpenCheck', description: 'Review dated announcements from institutions', headerParent: '/exams', footerParent: '/exams' },
    { url: '/mba-admission-policies', label: 'MBA admission policies', icon: 'BookOpenCheck', description: 'Official IIM and management admission routes', headerParent: '/courses', footerParent: '/counselling' },
    { url: '/law-admission-policies', label: 'Law admission policies', icon: 'BookOpenCheck', description: 'Official CLAT and AILET institution routes', headerParent: '/courses', footerParent: '/counselling' },
] as const;

const normalizedPath = (url: string) => url.split(/[?#]/, 1)[0].replace(/\/$/, '');

function containsRoute(nodes: NavNode[], route: string): boolean {
    return nodes.some((node) => normalizedPath(node.url) === route || containsRoute(node.children, route));
}

/**
 * Older installations have no CMS rows for the new student tools. Supply links
 * inside their existing public navigation groups, but never replace configured
 * nodes. A CMS entry (even inactive/archived) makes that route editor-controlled:
 * adding and then disabling the entry suppresses the bootstrap shortcut.
 */
export function studentToolNavigation(
    nodes: NavNode[],
    menu: 'header' | 'footer',
    configuredUrls: string[] = [],
    usingFallback = false,
): NavNode[] {
    const configured = new Set(configuredUrls.map(normalizedPath));
    const tools = new Set(STUDENT_TOOL_LINKS.map((link) => link.url as string));
    const pruneFallback = (items: NavNode[]): NavNode[] => items
        .filter((node) => !(usingFallback && tools.has(normalizedPath(node.url)) && configured.has(normalizedPath(node.url))))
        .map((node) => ({ ...node, children: pruneFallback(node.children) }));

    let result = pruneFallback(nodes);
    for (const tool of STUDENT_TOOL_LINKS) {
        if (configured.has(tool.url) || containsRoute(result, tool.url)) continue;
        const parentUrl = menu === 'header' ? tool.headerParent : tool.footerParent;
        result = result.map((node) => {
            if (normalizedPath(node.url) !== parentUrl || !node.children.length || node.visibility !== 'public' || node.requiredPermission) return node;
            const child: NavNode = {
                id: `bootstrap-${menu}-${tool.url.slice(1)}`,
                label: tool.label,
                url: tool.url,
                icon: tool.icon,
                description: tool.description,
                itemType: 'link',
                columnGroup: menu === 'header' && node.itemType === 'mega' ? 'Tools' : undefined,
                isNew: false,
                isFeatured: true,
                openInNewTab: false,
                visibility: 'public',
                children: [],
            };
            return { ...node, children: [...node.children, child] };
        });
    }
    return result;
}
