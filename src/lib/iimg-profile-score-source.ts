import 'server-only';
import {CAT_POLICIES} from './cat-minimum-criteria';
import {IIMG_PROFILE_POLICY,type IimgScope} from './iimg-profile-score';

/** Reuse the exact reviewed Stage I criteria rows, unchanged. Fail closed if
 * the parent policy or scope changes; never substitute a different edition. */
export function iimgReviewedScopes():IimgScope[]{
 const p=CAT_POLICIES.find(p=>p.id==='iimg-mba');
 if(!p||p.examYear!==2026||p.academicCycle!=='2027-29'||p.sourceUrl!==IIMG_PROFILE_POLICY.source||p.programme!=='MBA'||p.minimumWording!=='at-least'||p.rows.length!==10)throw new Error('IIM Guwahati Stage I scope mismatch');
 const expected={GENERAL:[90,75],EWS:[75,60],'NC-OBC':[75,60],SC:[50,45],ST:[30,25]};
 const keys=new Set<string>();
 return p.rows.map(row=>{
  if(!Object.hasOwn(expected,row.categoryLabel)||!['Non-PwBD CAT Cut-off','PwBD CAT Cut-off'].includes(row.sourceColumn??''))throw new Error('IIM Guwahati category scope mismatch');
  const categoryLabel=row.categoryLabel as IimgScope['categoryLabel'],sourceColumn=row.sourceColumn as IimgScope['sourceColumn'];
  const pwbd=sourceColumn==='PwBD CAT Cut-off',k=categoryLabel+'/'+sourceColumn;
  const [overall,section]=pwbd?[30,25]:expected[categoryLabel];
  if(keys.has(k)||row.overall!==overall||row.varc!==section||row.dilr!==section||row.qa!==section)throw new Error('IIM Guwahati Stage I criteria mismatch');
  keys.add(k);
  return {categoryLabel,sourceColumn,overall,varc:section,dilr:section,qa:section,degreeMinimum:pwbd||categoryLabel==='SC'||categoryLabel==='ST'?45:50};
 });
}
