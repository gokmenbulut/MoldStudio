import {test,expect} from '@playwright/test';
test('sample import, WebGL preview, local mold generation and STL download',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('#viewport canvas')).toBeVisible();
  await page.locator('#sample').click();
  await expect(page.locator('#modelinfo')).toContainText('12 triangles',{timeout:20000});
  await expect(page.locator('#status')).toContainText('Model loaded');
  await page.locator('#generate').click();
  await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
  await expect(page.locator('#report')).toContainText('Silicone estimate');
  const download=page.waitForEvent('download');await page.getByRole('button',{name:'Download mold-box.stl'}).click();expect((await download).suggestedFilename()).toBe('mold-box.stl');
  await page.screenshot({path:'test-results/moldstudio-web.png'});
  await page.locator('#mode').selectOption('split');
  await page.locator('#generate').click();
  await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
  await expect(page.getByRole('button',{name:'Download negative-lower.stl'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Download negative-upper.stl'})).toBeVisible();
  expect(errors).toEqual([]);
});

test('source units update physical dimensions and repair preserves original',async({page})=>{
  await page.goto('/');
  await page.locator('#sample').click();
  await expect(page.locator('#status')).toContainText('Model loaded',{timeout:20000});
  await page.locator('#unit').selectOption('cm');
  await expect(page.locator('#sizeinfo')).toContainText('500.00 × 400.00 × 650.00 mm');
  await page.locator('#unit').selectOption('mm');
  await page.locator('#repairTolerance').fill('0');
  await page.locator('#repair').click();
  await expect(page.locator('#repairInfo')).toContainText('Solid kernel accepted candidate',{timeout:30000});
  await page.locator('#restore').click();
  await expect(page.locator('#status')).toContainText('Original STL restored');
  await page.locator('#gridVisible').uncheck();
  await page.locator('#generate').click();
  await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
});
