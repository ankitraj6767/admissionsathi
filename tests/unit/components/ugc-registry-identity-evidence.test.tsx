// @vitest-environment jsdom
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import SourceInstitutionPage,{generateMetadata} from '@/app/(public)/official-institution-catalogue/[kind]/[sourceId]/page';
import {getUgcRegistryIdentityEvidence} from '@/lib/ugc-registry-identity-evidence';
import {getUgcRegistrySourceRows,UGC_REGISTRY_SOURCE,getUgcRegistrySourceRecord} from '@/lib/ugc-registry-data';
import eight from '../../../data/verified/ugc-additional-eight-source-readiness-r80.json';
import ten from '../../../data/verified/ugc-additional-ten-source-readiness-r81.json';
import twelve from '../../../data/verified/ugc-additional-twelve-source-readiness-r83.json';
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href}>{children}</a>}));
afterEach(cleanup);
const candidates=[...eight.candidates,...ten.candidates,...twelve.candidates];
it('matches exactly 30 reviewed source identities, every other registry row abstains',()=>{
 const accepted=getUgcRegistrySourceRows().filter(row=>getUgcRegistryIdentityEvidence(row,UGC_REGISTRY_SOURCE.retrievedOn));
 expect(accepted.map(row=>row.sourceId).sort()).toEqual(candidates.map(c=>c.sourceId).sort());
 expect(accepted).toHaveLength(30);expect(getUgcRegistrySourceRows()).toHaveLength(2807);
 for(const c of candidates){
  const row=getUgcRegistrySourceRecord('university',c.sourceId)!;
  expect(getUgcRegistryIdentityEvidence(row,UGC_REGISTRY_SOURCE.retrievedOn)).toMatchObject({name:c.issuerReviewedName,postalLocality:c.postalCity,state:c.state,pin:c.listedPostalPin,website:c.officialWebsite,location:c.issuerLocationEvidenceUrl,type:c.issuerTypeEvidenceUrl});
 }
});
it('rejects exact-ID row tampering, wrong snapshot, copied identities and withheld source rows',()=>{
 const row=getUgcRegistrySourceRecord('university','ugc-university-654')!;
 expect(row.kind).toBe('university');
 if(row.kind!=='university')throw Error('test fixture');
 for(const patch of [{name:row.name+' '},{address:row.address+' '},{status:'changed'},{state:'Bihar'},{pincode:'000000'},{sourceRow:'215'},{websiteListed:'https://invalid.example/'},{universityType:'Private'},{sourceId:'ugc-university-215'}]){
  expect(getUgcRegistryIdentityEvidence({...row,...patch},UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
 }
 expect(getUgcRegistryIdentityEvidence(row,'2026-12-28')).toBeNull();
 for(const id of ['400','1288','1292','1008','367','368','1041'])expect(getUgcRegistryIdentityEvidence(getUgcRegistrySourceRecord('university','ugc-university-'+id)!,UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
});
it('renders only one bounded source panel per exact detail, retains noindex, no canonical routes or changed programme claim',async()=>{
 for(const c of candidates){
  const props={params:Promise.resolve({kind:'university',sourceId:c.sourceId})};
  const {container}=render(await SourceInstitutionPage(props));
  const section=container.querySelector('[aria-labelledby="reviewed-university-identity"]') as HTMLElement;
  expect(section).toBeInTheDocument();
  expect(within(section).getByText(c.issuerReviewedName)).toBeInTheDocument();
  expect(within(section).getByText(c.listedPostalPin)).toBeInTheDocument();
  expect(within(section).getByText(c.postalCity+', '+c.state)).toBeInTheDocument();
  expect(within(section).getByText(/not a published Admissionsathi college profile, current programme approval or open admissions/)).toBeInTheDocument();
  const links=within(section).getAllByRole('link');
  expect(links.map(a=>a.getAttribute('href'))).toEqual([c.officialWebsite,c.issuerLocationEvidenceUrl,c.issuerTypeEvidenceUrl]);
  for(const link of links){expect(link).toHaveAttribute('target','_blank');expect(link).toHaveAttribute('rel','noopener noreferrer');}
  expect(container.querySelectorAll('[aria-labelledby="reviewed-university-identity"]')).toHaveLength(1);
  expect(screen.getAllByText('Not verified in this source record')).toHaveLength(8);
  expect((await generateMetadata(props)).robots).toMatchObject({index:false,follow:true});
  expect(section.innerHTML.length).toBeLessThan(5000);
  cleanup();
 }
 render(await SourceInstitutionPage({params:Promise.resolve({kind:'university',sourceId:'ugc-university-400'})}));
 expect(screen.queryByRole('heading',{name:'Reviewed university identity references'})).toBeNull();
});
it('fails closed for altered report manifest without broadening any source identity',async()=>{
 vi.resetModules();
 vi.doMock('../../../data/verified/ugc-additional-ten-source-readiness-r81.json',()=>({default:{...ten,reviewedOn:'2026-12-29'}}));
 try{
  const altered=await import('@/lib/ugc-registry-identity-evidence');
  expect(altered.getUgcRegistryIdentityEvidence(getUgcRegistrySourceRecord('university','ugc-university-709')!,UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
  expect(altered.getUgcRegistryIdentityEvidence(getUgcRegistrySourceRecord('university','ugc-university-654')!,UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
 }finally{vi.doUnmock('../../../data/verified/ugc-additional-ten-source-readiness-r81.json');vi.resetModules();}
});
