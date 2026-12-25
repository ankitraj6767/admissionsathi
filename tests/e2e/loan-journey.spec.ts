import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow, gotoStable } from './helpers';

test('mobile model distinguishes blank and zero and keeps the schedule inside a scroll region',async({page})=>{
    await page.setViewportSize({width:320,height:720});
    await gotoStable(page,'/education-loans/calculator');
    const rate=page.getByLabel('Assumed fixed annual interest rate (%)');
    await rate.fill('');
    await expect(page.getByRole('button',{name:'Save this calculation'})).toBeDisabled();
    await expect(page.getByRole('heading',{name:'Modelled EMI'})).toHaveCount(0);
    await rate.fill('0');
    await page.getByLabel('Hypothetical loan amount (₹)').fill('12000');
    await page.getByLabel('Repayment period (months)').fill('12');
    await page.getByLabel('Assumed moratorium (months)').fill('0');
    await page.getByLabel('Assumed processing fee (%)').fill('0');
    await expect(page.getByRole('heading',{name:'Modelled EMI'})).toBeVisible();
    await page.getByRole('button',{name:'Show amortisation schedule'}).click();
    const region=page.getByRole('region',{name:'Scrollable monthly repayment schedule'});
    await expect(region).toBeVisible();
    await expect(region).toHaveAttribute('tabindex','0');
    await expectNoHorizontalOverflow(page,'loan calculator at 320px');
});

test('mobile lender catalogue and comparison do not force wide tables or treat missing terms as offers',async({page})=>{
    await page.setViewportSize({width:320,height:720});
    await gotoStable(page,'/education-loans');
    await expectNoHorizontalOverflow(page,'lender catalogue at 320px');
    await gotoStable(page,'/education-loans/compare');
    const selects=page.locator('select[id^="compare-loan-"]');
    if(await selects.count()){
        await expect(selects.first()).toBeVisible();
        for(const control of await selects.all())await control.selectOption('');
        await expect(page.getByText(/No default selection is added back automatically/)).toBeVisible();
    }
    await expect(page.getByText(/not verified current offers/)).toBeVisible();
    await expectNoHorizontalOverflow(page,'lender comparison at 320px');
});
