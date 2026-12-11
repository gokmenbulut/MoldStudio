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
 test.setTimeout(180000);
 await page.goto('/');
 await page.locator('#sampleJar').click();
 await expect(page.locator('#mode')).toHaveValue('core',{timeout:30000});
 await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#generate').click();
 await expect(page.locator('#status')).toContainText('Mold generated',{timeout:90000});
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

test('3D adapted tooling sample shows separate printable parts and silicone reference',async({page})=>{
 test.setTimeout(180000);
 await page.goto('/');
 await page.locator('#sampleAdapted').click();
 await expect(page.locator('#mode')).toHaveValue('adapted',{timeout:30000});
 await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#clearance').fill('5');
 await page.locator('#wall').fill('2');
 await page.locator('#pourRadius').fill('2');
 await page.locator('#generate').click();
 await expect(page.locator('#status')).toContainText('Mold generated',{timeout:100000});
 for(const name of ['adapted-shell-left','adapted-shell-right','adapted-base'])await expect(page.getByRole('button',{name:'Download '+name+'.stl',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Download silicone-reference.stl (reference only)'})).toBeVisible();
 await expect(page.locator('#report')).toContainText('Body volume saving');
 await page.screenshot({path:'test-results/moldstudio-adapted-assembly.png'});
 await page.locator('#partSelect').selectOption('3');
 await page.locator('#showMaster').uncheck();
 await page.locator('#transparent').uncheck();
 await page.locator('#fit').click();
 await page.screenshot({path:'test-results/moldstudio-adapted-silicone.png'});
});

test('open source can generate silhouette tooling without claiming silicone volume',async({page})=>{
 await page.goto('/');
 const stl='solid open\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 10 0 0\nvertex 0 10 5\nendloop\nendfacet\nendsolid open';
 await page.locator('#file').setInputFiles({name:'open.stl',mimeType:'model/stl',buffer:Buffer.from(stl)});
 await expect(page.locator('#status')).toContainText('Model displayed. Try mesh repair');
 await page.locator('#unit').selectOption('mm');
 await page.locator('#mode').selectOption('profile');
 await page.locator('#generate').click();
 await expect(page.locator('#status')).toContainText('Mold generated',{timeout:45000});
 await expect(page.locator('#report')).toContainText('Gross cavity capacity');
 await expect(page.locator('#report')).toContainText('Not available');
 for(const name of ['profile-shell-left','profile-shell-right','profile-base'])await expect(page.getByRole('button',{name:'Download '+name+'.stl',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:/profile-silicone-reference/})).toHaveCount(0);
 await page.locator('#explode').check();
 await page.locator('#fit').click();
 await page.screenshot({path:'test-results/moldstudio-profile.png'});
});

test('vessel filler tooling produces registered bridge and separate silicone references',async({page})=>{
 test.setTimeout(180000);
 await page.goto('/');
 await page.locator('#sampleVessel').click();
 await expect(page.locator('#mode')).toHaveValue('vessel',{timeout:30000});
 await expect(page.locator('#bottom')).toHaveValue('5');
 await page.locator('#generate').click();
 await expect(page.locator('#status')).toContainText('Mold generated',{timeout:90000});
 await expect(page.getByRole('button',{name:'Download vessel-filler-bridge.stl'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Download vessel-silicone-inner-reference.stl (reference only)'})).toBeVisible();
 await expect(page.locator('#report')).toContainText('Displaced cavity volume');
 await page.locator('#sectionEnabled').check();
 await page.locator('#sectionAxis').selectOption('y');
 await page.screenshot({path:'test-results/moldstudio-vessel-filler.png'});
});

test('workflow guidance redirects open STL and vessel base hardware exports',async({page})=>{
 test.setTimeout(180000);
 await page.goto('/');
 const stl='solid open\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 10 0 0\nvertex 0 10 5\nendloop\nendfacet\nendsolid open';
 await page.locator('#file').setInputFiles({name:'open.stl',mimeType:'model/stl',buffer:Buffer.from(stl)});
 await expect(page.locator('#status')).toContainText('Model displayed. Try mesh repair');
 await page.locator('#unit').selectOption('mm');
 await page.locator('#mode').selectOption('core');
 await expect(page.locator('#workflowGuide')).toHaveAttribute('data-level','blocked');
 await page.locator('#workflowProfile').click();
 await expect(page.locator('#mode')).toHaveValue('profile');
 await page.locator('#sampleVessel').click();
 await expect(page.locator('#mode')).toHaveValue('vessel');
 await page.locator('#vesselMounts').check();
 await page.locator('#vesselGasket').check();
 await page.locator('#generate').click();
 await expect(page.locator('#status')).toContainText('Mold generated',{timeout:90000});
 await expect(page.locator('#report')).toContainText('Base fasteners');
 await expect(page.locator('#report')).toContainText('Base gasket groove');
 await expect(page.locator('#explode')).not.toBeChecked();
 await page.locator('#explode').check();
 await page.screenshot({path:'test-results/moldstudio-vessel-base-hardware.png'});
});

test('small hole repair is opt-in and original can be restored',async({page})=>{
 await page.goto('/');
 // One missing triangular facet in a narrow end of a synthetic prism.
 const a=[0,0,0],b=[20,0,0],c=[20,.3,0],d=[0,.3,0],e=[0,0,.3],f=[20,0,.3],g=[20,.3,.3],h=[0,.3,.3];
 const faces=[[a,c,b],[a,d,c],[e,f,g],[e,g,h],[a,b,f],[a,f,e],[d,h,g],[d,g,c],[a,e,h],[a,h,d],[b,c,g]];
 const stl='solid fixture\n'+faces.map(face=>'facet normal 0 0 0\nouter loop\n'+face.map(p=>'vertex '+p.join(' ')).join('\n')+'\nendloop\nendfacet').join('\n')+'\nendsolid fixture';
 await page.locator('#file').setInputFiles({name:'small-hole.stl',mimeType:'model/stl',buffer:Buffer.from(stl)});
 await expect(page.locator('#status')).toContainText('Model displayed. Try mesh repair');
 await page.locator('#unit').selectOption('mm');
 await page.locator('#repairTolerance').fill('0');
 await page.locator('#patchHoles').check();
 await page.locator('#holeDiameter').fill('0.5');
 await page.locator('#repair').click();
 await expect(page.locator('#repairInfo')).toContainText('Small holes patched: 1',{timeout:30000});
 await expect(page.locator('#repairInfo')).toContainText('Solid kernel accepted candidate');
 await page.locator('#restore').click();
 await expect(page.locator('#modelinfo')).toContainText('3 boundary');
});

test('vessel seam hardware toggles invalidate stale exports and persist in a project',async({page})=>{
 test.setTimeout(180000);
 await page.goto('/');
 await page.locator('#sampleVessel').click();
 await expect(page.locator('#mode')).toHaveValue('vessel');
 await page.locator('#vesselMounts').check();await page.locator('#vesselGasket').check();
 await page.locator('#vesselSeamBolts').check();await page.locator('#vesselSeamGasket').check();
 await page.locator('#generate').click();
 await expect(page.locator('#status')).toContainText('Mold generated',{timeout:90000});
 await expect(page.locator('#report')).toContainText('Seam fasteners');
 await expect(page.locator('#report')).toContainText('Vertical gasket grooves');
 await page.locator('#transparent').uncheck();
 await page.locator('#showMaster').uncheck();
 await page.screenshot({path:'test-results/moldstudio-vessel-seam.png'});
 await page.locator('#vesselSeamBolts').uncheck();
 await expect(page.locator('#exports')).toBeEmpty();
 await page.locator('#vesselSeamBolts').check();
 const pending=page.waitForEvent('download');await page.locator('#saveProject').click();const saved=await pending;
 await page.reload();await page.locator('#projectFile').setInputFiles(await saved.path());
 await expect(page.locator('#status')).toContainText('Project opened');
 await expect(page.locator('#vesselSeamBolts')).toBeChecked();
 await expect(page.locator('#vesselSeamGasket')).toBeChecked();
});

test('morph tools and preview movement preserve exported STL bytes',async({page})=>{
 test.setTimeout(180000);
 await page.goto('/');
 await page.locator('#sampleAdapted').click();
 await expect(page.locator('#mode')).toHaveValue('adapted');
 await page.locator('#mode').selectOption('morph');
 await page.locator('#clearance').fill('4');await page.locator('#wall').fill('2');
 await page.locator('#top').fill('4');await page.locator('#morphStep').fill('3');
 await page.locator('#generate').click();
 await expect(page.locator('#status')).toContainText('Mold generated',{timeout:100000});
 await expect(page.locator('#report')).toContainText('Morph bands');
 const getBytes=async()=>{const p=page.waitForEvent('download');await page.getByRole('button',{name:'Download morph-shell-left.stl',exact:true}).click();const d=await p,stream=await d.createReadStream(),chunks=[];for await(const c of stream)chunks.push(c);return Buffer.concat(chunks);};
 const before=await getBytes();
 await page.locator('#moveEnabled').check();await page.locator('#moveTarget').selectOption('0');
 await page.locator('#moveX').fill('-20');await page.locator('#moveX').blur();
 await expect(page.locator('#moveX')).toHaveValue('-20.00');
 await page.locator('#moveZ').fill('10');await page.locator('#moveZ').blur();
 await expect(page.locator('#moveZ')).toHaveValue('10.00');
 expect(await getBytes()).toEqual(before);
 await page.screenshot({path:'test-results/moldstudio-morph-move.png'});
 await page.locator('#resetMove').click();await expect(page.locator('#moveX')).toHaveValue('0.00');
 await page.locator('#moveEnabled').uncheck();
 await page.locator('#transparent').uncheck();await page.locator('#showMaster').uncheck();
 await page.screenshot({path:'test-results/moldstudio-morph-assembly.png'});
});
