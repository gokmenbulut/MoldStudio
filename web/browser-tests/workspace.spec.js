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

test('section preview and individual mold selection do not modify exported geometry',async({page})=>{
 await page.goto('/');
 await page.locator('#sample').click();
 await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#mode').selectOption('split');
 await page.locator('#ventRadius').fill('1');
 await page.locator('#ventX').fill('10');
 await page.locator('#generate').click();
 await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await expect(page.locator('#report')).toContainText('2 (pour + vent)');
 const downloadBytes=async()=>{
   const p=page.waitForEvent('download');
   await page.getByRole('button',{name:'Download negative-upper.stl'}).click();
   const file=await p;
   const stream=await file.createReadStream(),chunks=[];
   for await(const chunk of stream)chunks.push(chunk);
   return Buffer.concat(chunks);
 };
 const before=await downloadBytes();
 await page.locator('#partSelect').selectOption('1');
 await page.locator('#sectionEnabled').check();
 await page.locator('#sectionAxis').selectOption('x');
 await page.locator('#sectionPosition').fill('75');
 await expect(page.locator('#sectionValue')).toContainText('X =');
 await page.locator('#sectionFlip').check();
 await page.screenshot({path:'test-results/moldstudio-section.png'});
 expect(await downloadBytes()).toEqual(before);
 await page.locator('#sectionEnabled').uncheck();
 await expect(page.locator('#sectionPosition')).toBeDisabled();
});

test('local project round trip restores units, mold settings and repair candidate',async({page})=>{
 await page.goto('/');
 await page.locator('#sample').click();
 await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#unit').selectOption('cm');
 await page.locator('#clearance').fill('12');
 await page.locator('#repairTolerance').fill('0');
 await page.locator('#repair').click();
 await expect(page.locator('#repairInfo')).toContainText('Solid kernel accepted candidate',{timeout:30000});
 const pending=page.waitForEvent('download');await page.locator('#saveProject').click();
 const saved=await pending;
 await page.reload();
 await page.locator('#projectFile').setInputFiles(await saved.path());
 await expect(page.locator('#status')).toContainText('Project opened',{timeout:30000});
 await expect(page.locator('#unit')).toHaveValue('cm');
 await expect(page.locator('#clearance')).toHaveValue('12');
 await expect(page.locator('#sizeinfo')).toContainText('500.00 × 400.00 × 650.00 mm');
 await expect(page.locator('#restore')).toBeVisible();
 await page.locator('#generate').click();
 await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await expect(page.locator('#report')).toContainText('530.00 × 430.00 × 663.00 mm');
 await page.locator('#restore').click();
 await expect(page.locator('#status')).toContainText('Original STL restored');
 await page.locator('#projectFile').setInputFiles({name:'invalid.moldstudio',mimeType:'application/octet-stream',buffer:Buffer.from('bad')});
 await expect(page.locator('#status')).toContainText('Project could not be opened');
 await expect(page.locator('#modelinfo')).toContainText('Sample master.stl');
});

test('supported hollow vessel sample generates registered outer and core bridge',async({page})=>{
 await page.goto('/');
 await page.locator('#sampleJar').click();
 await expect(page.locator('#mode')).toHaveValue('core',{timeout:30000});
 await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#generate').click();
 await expect(page.locator('#status')).toContainText('Mold generated',{timeout:45000});
 await expect(page.getByRole('button',{name:'Download supported-outer-negative.stl'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Download supported-core-bridge.stl'})).toBeVisible();
 await expect(page.locator('#report')).toContainText('Bridge gap');
 await page.locator('#explode').uncheck();
 await page.locator('#showMaster').check();
 await page.locator('#sectionEnabled').check();
 await page.locator('#sectionAxis').selectOption('y');
 await page.screenshot({path:'test-results/moldstudio-supported-core.png'});
});

test('open STL defect overlay displays boundaries and is reset on import',async({page})=>{
 await page.goto('/');
 const stl='solid open\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 10 0 0\nvertex 0 10 5\nendloop\nendfacet\nendsolid open';
 await page.locator('#file').setInputFiles({name:'open.stl',mimeType:'model/stl',buffer:Buffer.from(stl)});
 await expect(page.locator('#status')).toContainText('Model displayed. Try mesh repair');
 await page.locator('#showDefects').click();
 await expect(page.locator('#defectInfo')).toContainText('Red: 3 open edges');
 await expect(page.locator('#showDefects')).toHaveText('Hide mesh defects');
 await page.screenshot({path:'test-results/moldstudio-mesh-defects.png'});
 await page.locator('#showDefects').click();
 await expect(page.locator('#defectInfo')).toHaveText('');
 await page.locator('#sample').click();
 await expect(page.locator('#status')).toContainText('Model loaded');
 await expect(page.locator('#showDefects')).toHaveText('Show mesh defects');
});
