import{expect,test}from '@playwright/test';
const route='/official-online-distance-programmes';
test('DEB progressive source filters keep count and controls in sync with URL Back/Forward',async({page})=>{
 await page.goto(route+'?q=English&mode=online',{waitUntil:'domcontentloaded'});const form=page.getByRole('search',{name:'Search official programme listings'}),q=form.getByLabel('Programme or institution'),mode=form.getByLabel('Study mode'),level=form.getByLabel('Level'),results=page.locator('section[aria-labelledby="official-deb-results"] [role="status"]');await expect(q).toHaveValue('English');await expect(mode).toHaveValue('online');const filtered=await results.innerText();await page.evaluate(()=>{document.documentElement.dataset.debDocumentFixture='started'});
 await form.getByRole('link',{name:'Clear filters'}).click();await expect(results).not.toHaveText(filtered);await expect(q).toHaveValue('');await expect(mode).toHaveValue('');const all=await results.innerText();
 await page.goBack({waitUntil:'domcontentloaded'});await expect(results).toHaveText(filtered);await expect(q).toHaveValue('English');await expect(mode).toHaveValue('online');
 await page.goForward({waitUntil:'domcontentloaded'});await expect(results).toHaveText(all);await expect(mode).toHaveValue('');
 await q.fill('English');await mode.selectOption('odl');await level.selectOption('pg');await q.press('Enter');await page.waitForURL(u=>u.pathname===route&&u.searchParams.get('q')==='English'&&u.searchParams.get('mode')==='odl'&&u.searchParams.get('level')==='pg',{waitUntil:'domcontentloaded'});await expect(q).toHaveValue('English');await expect(mode).toHaveValue('odl');await expect(level).toHaveValue('pg');expect(await page.locator('html').getAttribute('data-deb-document-fixture')).toBe('started');
 await page.goBack({waitUntil:'domcontentloaded'});await expect(results).toHaveText(all);await expect(q).toHaveValue('');await expect(mode).toHaveValue('');await expect(level).toHaveValue('');
});
