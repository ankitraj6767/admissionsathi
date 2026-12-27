import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RESERVED_PAGE_SLUGS, StaticPage } from '@/db/models/site.model';

const sourceRoutes = ['josaa-historical-drift', 'neet-ug-mcc-historical-drift', 'nift-ug-round-movement', 'ccmt-gate-round-movement', 'neet-ug-mcc-second-special-stray-ranks', 'neet-pg-mcc-round2-historical-ranks', 'neet-ug-mcc-round2-historical-ranks', 'neet-pg-historical-qualification', 'du-cuet-economics-yearly-evidence', 'bitsat-historical-cutoffs', 'du-cuet-pg-historical-scores', 'josaa-final-stage-backtest', 'neet-ug-2025-rank-anchors', 'jee-advanced-category-rank-evidence', 'iim-guwahati-profile-score', 'non-iim-mba-score-policies', 'iit-jam-historical-ranks', 'gujarat-medical-historical-ranks', 'gujarat-medical-historical-drift', 'maharashtra-mba-cap-historical-cutoffs', 'andhra-medical-historical-ranks', 'comedk-historical-cutoffs', 'bihar-ugmac-historical-ranks', 'bihar-ugmac-round2-historical-ranks', 'comedk-architecture-historical-ranks', 'bihar-ugmac-round3-historical-ranks', 'maharashtra-law-glc-historical-cutoffs', 'mp-mba-2025-historical-ranks', 'mp-medical-round2-historical-ranks', 'comedk-gm-historical-drift', 'chhattisgarh-medical-historical-ranks', 'nift-2023-historical-cmr', 'bihar-pgmac-historical-ranks', 'mp-dte-full-2025-historical-ranks', 'bihar-pgmac-round2-historical-ranks'] as const;

describe('new official evidence routes are protected from CMS slug collisions',()=>{
    it.each(sourceRoutes)('reserves the exact real static route %s',slug=>{
        expect(existsSync(resolve(process.cwd(), 'src/app/(public)', slug, 'page.tsx'))).toBe(true);
        expect(RESERVED_PAGE_SLUGS.filter(s=>s===slug)).toHaveLength(1);
        const fixture=new StaticPage({title:'Fixture only',slug});
        expect(fixture.validateSync(['slug'])?.errors.slug?.message).toContain('reserved by an application route');
    });
    it('still permits an unrelated editorial slug without touching database state',()=>{
        const fixture=new StaticPage({title:'Fixture only',slug:'independent-editorial-fixture'});
        expect(fixture.validateSync(['slug'])).toBeUndefined();
    });
});
