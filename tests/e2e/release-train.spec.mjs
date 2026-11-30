import {test,expect} from '@playwright/test';

// One realistic phone journey through the integrated, not stacked, Alpha
// candidate. No broker login, financial secrets or personal portfolios.
test('one Alpha session exposes new-stock inspection, issuer evidence and local OST/AOT comparison together',async({page})=>{
 await page.route('**/*.json*',r=>r.fulfill({json:{assets:{},items:[],dividends:[],rockets:[]}}));
 await page.route('**/*.workers.dev/**',r=>r.fulfill({json:{assets:{}}}));
 await page.goto('/');
 const before=await page.evaluate(()=>JSON.stringify(state.holdings));
 await page.locator('.nav[data-view="newsView"]').click();
 await page.locator('#stockInspectionPanel summary').click();
 await expect(page.locator('#stockInspectionSymbol')).toBeVisible();
 await page.locator('#stockInspectionSymbol').fill('https://invalid.example');
 await page.locator('#stockInspectionRun').click();
 await expect(page.locator('#stockInspectionStatus')).toContainText('Anna oikea');
 await page.locator('[data-panel="dividendPanel"]').click();
 await expect(page.locator('#fiDividendIssuerList [data-fi-issuer]')).toHaveCount(3);
 await expect(page.locator('#fiDividendStatus')).toContainText('3 / 3');
 await page.locator('#accountComparison summary').click();
 await page.locator('#taxPrincipal').fill('1500');
 await page.locator('#taxYield').fill('5');
 await page.locator('#taxGrowth').fill('0');
 await page.locator('#taxReinvest').selectOption('yes');
 await page.locator('#taxCompare').click();
 await expect(page.locator('#taxResult')).toContainText('30 % skenaario');
 await expect(page.locator('#taxResult')).toContainText('34 % skenaario');
 expect(await page.evaluate(()=>JSON.stringify(state.holdings))).toBe(before);
 for(const width of [320,360,412]){
  await page.setViewportSize({width,height:880});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
});
