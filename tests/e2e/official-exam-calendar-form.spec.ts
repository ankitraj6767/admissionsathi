import{expect,test}from '@playwright/test';
const route='/official-exam-calendar';
test('source calendar form uses SPA GET navigation, preserves exact results and restores filter inputs with Back/Forward',async({page})=>{
    const response=await page.goto(route+'?q=KCET',{waitUntil:'domcontentloaded'});expect(response?.status()??200).toBeLessThan(400);
    const form=page.getByRole('search',{name:'Filter official exam source dates'}),q=form.getByLabel('Exam or issuer name'),result=page.locator('#calendar-source-results');
    const prior=await result.innerText();await expect(q).toHaveValue('KCET');await page.evaluate(()=>{document.documentElement.dataset.calendarDocumentFixture='started'});
    await q.fill('');await q.press('Enter');await page.waitForURL(u=>u.pathname===route&&!u.searchParams.get('q'),{waitUntil:'domcontentloaded'});await expect(result).not.toHaveText(prior);
    expect(await page.locator('html').getAttribute('data-calendar-document-fixture')).toBe('started');await expect(q).toHaveValue('');const unfiltered=await result.innerText();
    await page.goBack({waitUntil:'domcontentloaded'});await page.waitForURL(u=>u.pathname===route&&u.searchParams.get('q')==='KCET',{waitUntil:'domcontentloaded'});await expect(result).toHaveText(prior);await expect(q).toHaveValue('KCET');
    await page.goForward({waitUntil:'domcontentloaded'});await expect(result).toHaveText(unfiltered);await expect(q).toHaveValue('');
    await q.fill('CMI');await form.getByLabel('From calendar day').fill('2027-05-01');await form.getByLabel('To calendar day').fill('2027-04-01');await form.getByRole('button',{name:'Apply filters'}).click();await expect(page.getByRole('alert')).toHaveText(/from day must be on or before the to day/);await expect(result).toHaveText('No matching source milestones');expect(new URL(page.url()).searchParams.get('q')).toBe('CMI');
    await form.getByRole('link',{name:'Clear filters'}).click();await expect(result).toHaveText(unfiltered);await expect(q).toHaveValue('');await expect(form.getByLabel('From calendar day')).toHaveValue('');await expect(page.locator('html').getAttribute('data-calendar-document-fixture')).toBe('started');
});
test('source calendar still submits native GET without JavaScript',async({browser,baseURL})=>{
    const context=await browser.newContext({baseURL,javaScriptEnabled:false});try{const page=await context.newPage();await page.goto(route,{waitUntil:'domcontentloaded'});const form=page.getByRole('search',{name:'Filter official exam source dates'});await form.getByLabel('Exam or issuer name').fill('KCET');await form.getByRole('button',{name:'Apply filters'}).click();await page.waitForURL(u=>u.pathname===route&&u.searchParams.get('q')==='KCET',{waitUntil:'domcontentloaded'});await expect(form.getByLabel('Exam or issuer name')).toHaveValue('KCET');await expect(page.locator('#calendar-source-results')).toContainText('source milestones');}finally{await context.close();}
});
