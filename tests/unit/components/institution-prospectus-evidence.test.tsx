import { describe,it,expect,vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactNode } from 'react';
vi.mock('@/components/shared/content-blocks',()=>({SectionCard:({title,description,children}:{title:string;description:string;children:ReactNode})=><section><h2>{title}</h2><p>{description}</p>{children}</section>}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:{href:string;children:ReactNode})=><a href={href}>{children}</a>}));

import { InstitutionProspectusEvidence } from '@/components/colleges/institution-prospectus-evidence';
import { institutionProspectusGroups } from '@/lib/institution-prospectus-programmes';
function profile(sourceId:string){
    const i=institutionProspectusGroups.find(g=>g.identity.sourceId===sourceId)!.identity;
    return {_id:'fixture',name:i.name,cityName:i.city,stateName:i.state,status:'published',isDeleted:false,ownership:'Government',
        contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
}
describe('institution prospectus evidence panel',()=>{
    it('shows original JMI programme mode/fees distinctly with source pages and historical route scope',()=>{
        const markup=renderToStaticMarkup(<InstitutionProspectusEvidence college={profile('IR-O-U-0108')} view="courses"/>);
        expect(markup).toContain('₹30,000');
        expect(markup).toContain('₹35,000');
        expect(markup).toContain('Annually');
        expect(markup).toContain('#page=25');
        expect(markup).toContain('#page=27');
        expect(markup).toContain('historical');
        expect(markup).toContain('online interview');
        expect(markup).toContain('dated official source references');
    });
    it('fee view retains exact DU first-year category basis and caveat, not full-programme claim',()=>{
        const markup=renderToStaticMarkup(<InstitutionProspectusEvidence college={profile('IR-O-U-0120')} view="fees"/>);
        expect(markup).toContain('₹12,070');
        expect(markup).toContain('year 1 only');
        expect(markup).toContain('included in the first-year total');
        expect(markup).toContain('not tuition-only or the entire programme cost');
    });
    it('admissions view shows reviewed general IGNOU date scope, not automatic per-programme application flags',()=>{
        const markup=renderToStaticMarkup(<InstitutionProspectusEvidence college={profile('issuer-ignou-new-delhi')} view="admissions"/>);
        expect(markup).toContain('2027-02-15');
        expect(markup).toContain('notified programmes');
        expect(markup).toContain('university announcement covers');
        expect(markup).not.toContain('admissionOpen');
    });
    it('unmatched canonical profiles cannot see another institution prospectus panel',()=>{
        const markup=renderToStaticMarkup(<InstitutionProspectusEvidence college={{...profile('IR-O-U-0120'),cityName:'Different city'}}/>);
        expect(markup).toBe('');
        expect(renderToStaticMarkup(<InstitutionProspectusEvidence college={{...profile('IR-O-U-0120'),ownership:'Private'}}/>)).toBe('');
    });
});
