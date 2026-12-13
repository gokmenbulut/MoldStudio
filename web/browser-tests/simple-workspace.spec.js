import {test,expect} from '@playwright/test';
import Module from 'manifold-3d';
import {productionFixture} from '../test/production-fixtures.js';
import {binaryStl} from '../src/stl-binary.js';

test('default simple workspace generates and downloads without expert settings',async({page})=>{
 await page.setViewportSize({width:1440,height:900});await page.goto('/');
 await expect(page.locator('body')).toHaveClass(/simple-workspace/);
 await expect(page.locator('#advancedSettings')).toHaveAttribute('aria-pressed','false');
 await expect(page.locator('#purposePanel')).toBeHidden();
 await expect(page.locator('#moveTools')).toBeHidden();
 await expect(page.locator('#fitPanel')).toBeHidden();
 await expect(page.locator('#sample')).toBeVisible();
 await expect(page.locator('#mode')).toBeVisible();
 await expect(page.locator('#generate')).toBeDisabled();
 await page.locator('#sample').click();
 await expect(page.locator('#status')).toContainText('Model loaded');
 await expect(page.locator('#repairPanel')).toBeHidden();
 await page.locator('#clearance').fill('12');
 await page.locator('#wall').fill('4');
 await page.locator('#generate').click();
 await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await expect(page.locator('#report')).toContainText('Silicone estimate');
 const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Download mold-box.stl',exact:true}).click();
 expect((await pending).suggestedFilename()).toBe('mold-box.stl');
 await expect(page.getByRole('button',{name:'Download assembly ZIP',exact:true})).toBeVisible();
 const canvas=await page.locator('#viewport canvas').boundingBox();expect(canvas.height).toBeGreaterThanOrEqual(240);
 await page.screenshot({path:'test-results/moldstudio-simple-desktop.png'});
});

test('expert visibility toggle preserves existing mold settings and output',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#advancedSettings').click();
 await expect(page.locator('#repairPanel')).toBeVisible();await expect(page.locator('#fitPanel')).toBeVisible();
 await page.locator('#density').fill('1.2');await page.locator('#density').blur();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 const name='Download mold-box.stl';await expect(page.getByRole('button',{name,exact:true})).toBeVisible();
 await page.locator('#advancedSettings').click();
 await expect(page.locator('#density')).toBeHidden();await expect(page.locator('#density')).toHaveValue('1.2');
 await expect(page.getByRole('button',{name,exact:true})).toBeVisible();
 await page.locator('#advancedSettings').click();await expect(page.locator('#density')).toHaveValue('1.2');
 await page.locator('#language').selectOption('tr');await expect(page.locator('#advancedSettings')).toHaveText('Gelişmiş ayarları gizle');
 await page.locator('#advancedSettings').click();await expect(page.locator('#advancedSettings')).toHaveText('Gelişmiş ayarları göster');
});

test('simple mobile workflow puts model input before preview without horizontal overflow',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 const input=await page.locator('#designPanel').boundingBox(),preview=await page.locator('#viewport').boundingBox();
 expect(input.y).toBeLessThan(preview.y);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await expect(page.getByRole('button',{name:'Download mold-box.stl',exact:true})).toBeVisible();
 await page.screenshot({path:'test-results/moldstudio-simple-mobile.png',fullPage:true});
});

test('simple workflow creates and exports the supported common mold types',async({page})=>{
 test.setTimeout(180000);await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 for(const [mode,file] of [['tray','tray-box.stl'],['morph','morph-shell-left.stl'],['split','negative-upper.stl']]){
   await page.locator('#mode').selectOption(mode);
   await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:60000});
   await expect(page.getByRole('button',{name:'Download '+file,exact:true})).toBeVisible();
   await expect(page.locator('body')).toHaveClass(/simple-workspace/);
   const p=page.waitForEvent('download');await page.getByRole('button',{name:'Download '+file,exact:true}).click();
   expect((await p).suggestedFilename()).toBe(file);
 }
});

test('simple imported hollow vessel generates printable tools and separate silicone references',async({page})=>{
 test.setTimeout(180000);const w=await Module();w.setup();
 const fixture=productionFixture(w,'candle-jar');
 await page.goto('/');await page.locator('#file').setInputFiles({name:'candle-jar.stl',mimeType:'model/stl',buffer:Buffer.from(binaryStl(fixture.positions))});
 await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#unit').selectOption('mm');await page.locator('#mode').selectOption('vessel');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:90000});
 await expect(page.getByRole('button',{name:'Download vessel-filler-bridge.stl',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Download vessel-silicone-inner-reference.stl (reference only)',exact:true})).toBeVisible();
 const p=page.waitForEvent('download');await page.getByRole('button',{name:'Download vessel-base.stl',exact:true}).click();expect((await p).suggestedFilename()).toBe('vessel-base.stl');
});
