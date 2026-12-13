import {test,expect} from '@playwright/test';
// Exercise the full expert surface explicitly; default simple workflow has its own acceptance suite.
test.beforeEach(async({page})=>{await page.addInitScript(()=>{try{sessionStorage.setItem('moldstudio.advancedWorkspace','1');}catch{}});});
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

test('purpose cards, guided build and assembly ZIP export use current geometry',async({page})=>{
 await page.goto('/');
 await expect(page.locator('#guideStep')).toHaveText('Step 1 of 4');
 await page.locator('#sample').click();
 await expect(page.locator('#status')).toContainText('Model loaded');
 await expect(page.locator('#guideStep')).toHaveText('Step 3 of 4');
 await page.locator('#purposeCards button[data-mode="profile"]').click();
 await expect(page.locator('#mode')).toHaveValue('profile');
 await expect(page.locator('#purposeCards button[data-mode="profile"]')).toHaveAttribute('aria-pressed','true');
 await page.locator('#guideNext').click();
 await expect(page.locator('#status')).toContainText('Mold generated',{timeout:90000});
 await expect(page.locator('#guideStep')).toHaveText('Step 4 of 4');
 const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Download assembly ZIP'}).click();const d=await pending;
 expect(d.suggestedFilename()).toMatch(/-assembly\.zip$/);
 const stream=await d.createReadStream(),chunks=[];for await(const chunk of stream)chunks.push(chunk);const zip=Buffer.concat(chunks);
 expect(zip.readUInt32LE(0)).toBe(0x04034b50);
 expect(zip.includes(Buffer.from('print-parts/profile-shell-left.stl'))).toBe(true);
 expect(zip.includes(Buffer.from('reference-only/profile-silicone-reference.stl'))).toBe(true);
 await page.screenshot({path:'test-results/moldstudio-quick-guide.png'});
 await page.locator('#clearance').fill('12');await page.locator('#clearance').blur();
 await expect(page.locator('#guideStep')).toHaveText('Step 3 of 4');
 await expect(page.getByRole('button',{name:'Download assembly ZIP'})).toHaveCount(0);
});

test('morph sliding clips are separate printable parts and settings invalidate package',async({page})=>{
 test.setTimeout(180000);
 await page.goto('/');
 await page.locator('#sampleAdapted').click();
 await expect(page.locator('#mode')).toHaveValue('adapted');
 await page.locator('#mode').selectOption('morph');
 await page.locator('#clearance').fill('4');await page.locator('#wall').fill('2');
 await page.locator('#top').fill('4');await page.locator('#morphStep').fill('3');
 await page.locator('#morphClips').check();
 await page.locator('#morphClipSpacing').fill('24');
 await page.locator('#generate').click();
 await expect(page.locator('#status')).toContainText('Mold generated',{timeout:100000});
 await expect(page.locator('#report')).toContainText('Removable clips');
 await expect(page.getByRole('button',{name:'Download morph-clip-front-01.stl',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Download morph-clip-back-01.stl',exact:true})).toBeVisible();
 await page.locator('#transparent').uncheck();await page.locator('#showMaster').uncheck();
 await page.screenshot({path:'test-results/moldstudio-morph-clips.png'});
 const p=page.waitForEvent('download');await page.getByRole('button',{name:'Download assembly ZIP'}).click();const d=await p;
 const stream=await d.createReadStream(),chunks=[];for await(const chunk of stream)chunks.push(chunk);
 expect(Buffer.concat(chunks).includes(Buffer.from('print-parts/morph-clip-front-01.stl'))).toBe(true);
 await page.locator('#morphClips').uncheck();
 await expect(page.locator('#exports')).toBeEmpty();
});

test('detailed morph selection creates current exports and reports actual grid',async({page})=>{
 test.setTimeout(180000);
 await page.goto('/');
 await page.locator('#sampleAdapted').click();
 await expect(page.locator('#mode')).toHaveValue('adapted');
 await page.locator('#mode').selectOption('morph');
 await page.locator('#morphDetail').selectOption('concave');
 await expect(page.locator('#morphGrid')).toBeVisible();
 await page.locator('#clearance').fill('4');await page.locator('#wall').fill('2');
 await page.locator('#top').fill('4');await page.locator('#morphStep').fill('5');
 await page.locator('#generate').click();
 await expect(page.locator('#status')).toContainText('Mold generated',{timeout:100000});
 await expect(page.locator('#report')).toContainText('Detailed stepped');
 await expect(page.locator('#report')).toContainText('Actual detail grid');
 await expect(page.getByRole('button',{name:'Download assembly ZIP'})).toBeVisible();
 await page.locator('#transparent').uncheck();
 await page.screenshot({path:'test-results/moldstudio-morph-detail.png'});
 await page.locator('#morphDetail').selectOption('convex');
 await expect(page.locator('#exports')).toBeEmpty();
 await expect(page.locator('#morphGrid')).toBeHidden();
});

test('rounded Morph surface produces explicit rounded report and downloadable tools',async({page})=>{
 test.setTimeout(180000);
 await page.goto('/');
 await page.locator('#sampleAdapted').click();
 await expect(page.locator('#mode')).toHaveValue('adapted');
 await page.locator('#mode').selectOption('morph');
 await page.locator('#morphDetail').selectOption('rounded');
 await expect(page.locator('#morphGrid')).toBeVisible();
 await page.locator('#clearance').fill('4');await page.locator('#wall').fill('3');
 await page.locator('#top').fill('4');await page.locator('#generate').click();
 await expect(page.locator('#status')).toContainText('Mold generated',{timeout:100000});
 await expect(page.locator('#report')).toContainText('Rounded level-set');
 await expect(page.locator('#report')).toContainText('Rounding allowance');
 await expect(page.getByRole('button',{name:'Download assembly ZIP'})).toBeVisible();
 await page.locator('#transparent').uncheck();await page.locator('#showMaster').uncheck();
 await page.screenshot({path:'test-results/moldstudio-morph-rounded.png'});
});

test('multipart Morph uses editable plane settings and separate reference regions',async({page})=>{
 test.setTimeout(180000);await page.goto('/');
 await page.locator('#sampleAdapted').click();await expect(page.locator('#mode')).toHaveValue('adapted');
 await page.locator('#mode').selectOption('morph');
 await page.locator('#partingPanel summary').click();
 await page.locator('#siliconeCount').fill('3');await page.locator('#siliconeCount').blur();
 await page.locator('#siliconeAxis').selectOption('y');await page.locator('#siliconeShift').fill('2');
 await page.locator('#clearance').fill('4');await page.locator('#top').fill('4');
 await page.locator('#generate').click();
 await expect(page.locator('#status')).toContainText('Mold generated',{timeout:100000});
 await expect(page.locator('#report')).toContainText('Silicone regions');
 await expect(page.getByRole('button',{name:'Download morph-divider-1-1.stl',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Download morph-silicone-region-3.stl (reference only)',exact:true})).toBeVisible();
 await page.locator('#partSelect').selectOption('silicone');
 await page.locator('#explode').check();await page.locator('#transparent').uncheck();await page.locator('#showMaster').uncheck();
 await page.screenshot({path:'test-results/moldstudio-multipart-silicone.png'});
 await page.locator('#siliconeShift').fill('3');await page.locator('#siliconeShift').blur();
 await expect(page.locator('#exports')).toBeEmpty();
});

test('keyed silicone registration tools and stage preview invalidate correctly',async({page})=>{
 test.setTimeout(180000);await page.goto('/');
 await page.locator('#sampleAdapted').click();await expect(page.locator('#mode')).toHaveValue('adapted');
 await page.locator('#mode').selectOption('morph');await page.locator('#partingPanel summary').click();
 await page.locator('#siliconeCount').fill('3');await page.locator('#siliconeCount').blur();
 await page.locator('#siliconeKeys').check();await expect(page.locator('#siliconeKeyRadius')).toBeVisible();
 await page.locator('#clearance').fill('9');await page.locator('#top').fill('8');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:100000});
 await expect(page.locator('#report')).toContainText('Silicone registration keys');
 await page.locator('#partSelect').selectOption('stage-2');
 await expect(page.locator('#partSelect')).toHaveValue('stage-2');
 await page.screenshot({path:'test-results/moldstudio-keyed-stage.png'});
 await page.locator('#partSelect').selectOption('silicone');await page.locator('#explode').check();
 await page.locator('#showMaster').uncheck();await page.locator('#transparent').uncheck();await page.locator('#showParting').uncheck();
 await page.screenshot({path:'test-results/moldstudio-silicone-keys.png'});
 await page.locator('#siliconeKeys').uncheck();await expect(page.locator('#exports')).toBeEmpty();
 await expect(page.locator('#siliconeKeyFields')).toBeHidden();
});

test('Morph base hardware creates matching tool exports and persists project options',async({page})=>{
 test.setTimeout(180000);await page.goto('/');
 await page.locator('#sampleAdapted').click();await expect(page.locator('#mode')).toHaveValue('adapted');
 await page.locator('#mode').selectOption('morph');
 await page.locator('#clearance').fill('4');await page.locator('#top').fill('4');
 await page.locator('#morphBasePanel summary').click();await page.locator('#morphBaseBolts').check();
 await expect(page.locator('#morphBoltDiameter')).toBeVisible();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:100000});
 await expect(page.locator('#report')).toContainText('Morph base bolts');await expect(page.locator('#report')).toContainText('Bolt grip length');
 await expect(page.getByRole('button',{name:'Download morph-base.stl',exact:true})).toBeVisible();
 await page.locator('#showMaster').uncheck();await page.locator('#transparent').uncheck();await page.locator('#explode').check();
 await page.screenshot({path:'test-results/moldstudio-morph-base-mounts.png'});
 const p=page.waitForEvent('download');await page.locator('#saveProject').click();const saved=await p;
 await page.reload();await page.locator('#projectFile').setInputFiles(await saved.path());await expect(page.locator('#status')).toContainText('Project opened');
 await expect(page.locator('#morphBaseBolts')).toBeChecked();
 await page.locator('#morphBasePanel summary').click();
 await page.locator('#morphBaseBolts').uncheck();await expect(page.locator('#morphBaseFields')).toBeHidden();
 await expect(page.locator('#exports')).toBeEmpty();
});

test('opt-in T-junction stitching repairs matching chains and restores original',async({page})=>{
 await page.goto('/');
 const a=[0,0,0],b=[20,0,0],c=[20,10,0],e=[0,10,0],f=[0,0,10],g=[20,0,10],h=[20,10,10],i=[0,10,10],m=[10,0,0];
 const faces=[[a,c,b],[a,e,c],[f,g,h],[f,h,i],[a,m,g],[m,b,g],[a,g,f],[e,i,h],[e,h,c],[a,f,i],[a,i,e],[b,c,h],[b,h,g]];
 const stl='solid fixture\n'+faces.map(face=>'facet normal 0 0 0\nouter loop\n'+face.map(p=>'vertex '+p.join(' ')).join('\n')+'\nendloop\nendfacet').join('\n')+'\nendsolid fixture';
 await page.locator('#file').setInputFiles({name:'t-junction.stl',mimeType:'model/stl',buffer:Buffer.from(stl)});
 await expect(page.locator('#status')).toContainText('Model displayed. Try mesh repair');
 await page.locator('#unit').selectOption('mm');
 await page.locator('#repairTolerance').fill('0');await page.locator('#stitchSeams').check();
 await page.locator('#repair').click();
 await expect(page.locator('#repairInfo')).toContainText('T-junction seams stitched: 1',{timeout:30000});
 await expect(page.locator('#repairInfo')).toContainText('Solid kernel accepted candidate');
 await page.screenshot({path:'test-results/moldstudio-seam-repair.png'});
 await page.locator('#restore').click();
 await expect(page.locator('#modelinfo')).toContainText('3 boundary');
});

test('repair assistant previews region and requires explicit application',async({page})=>{
 await page.goto('/');
 const a=[0,0,0],b=[20,0,0],c=[20,10,0],e=[0,10,0],f=[0,0,10],g=[20,0,10],h=[20,10,10],i=[0,10,10],m=[10,0,0];
 const faces=[[a,c,b],[a,e,c],[f,g,h],[f,h,i],[a,m,g],[m,b,g],[a,g,f],[e,i,h],[e,h,c],[a,f,i],[a,i,e],[b,c,h],[b,h,g]];
 const stl='solid fixture\n'+faces.map(face=>'facet normal 0 0 0\nouter loop\n'+face.map(p=>'vertex '+p.join(' ')).join('\n')+'\nendloop\nendfacet').join('\n')+'\nendsolid fixture';
 await page.locator('#file').setInputFiles({name:'assistant-fixture.stl',mimeType:'model/stl',buffer:Buffer.from(stl)});
 await expect(page.locator('#status')).toContainText('Model displayed. Try mesh repair');
 await page.locator('#unit').selectOption('mm');
 await page.locator('#showDefects').click();
 await expect(page.locator('#defectRegion')).toBeVisible();
 await expect(page.locator('#regionInfo')).toContainText('Open: 3');
 await page.locator('#focusDefect').click();await expect(page.locator('#status')).toContainText('Focused defect region 1');
 await page.locator('#suggestRepair').click();await expect(page.locator('#suggestionInfo')).toContainText('Suggested: Precision',{timeout:30000});
 await expect(page.locator('#modelinfo')).toContainText('3 boundary');
 await page.screenshot({path:'test-results/moldstudio-repair-assistant.png'});
 await page.locator('#applySuggestion').click();await expect(page.locator('#repairInfo')).toContainText('Solid kernel accepted candidate');
 await expect(page.locator('#modelinfo')).toContainText('repair candidate');
 await page.locator('#restore').click();await expect(page.locator('#modelinfo')).toContainText('3 boundary');
});

test('voxel candidate preview is optional and original can be restored',async({page})=>{
 test.setTimeout(180000);await page.goto('/');
 await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#voxelPanel summary').click();await page.locator('#voxelBuild').click();
 await expect(page.locator('#voxelInfo')).toContainText('Kernel accepted approximate solid',{timeout:100000});
 await expect(page.locator('#modelinfo')).not.toContainText('repair candidate');
 await page.locator('#voxelCompare').click();await expect(page.locator('#status')).toContainText('not applied');
 await page.screenshot({path:'test-results/moldstudio-voxel-preview.png'});
 await page.locator('#voxelApply').click();await expect(page.locator('#modelinfo')).toContainText('repair candidate');
 await expect(page.locator('#repairInfo')).toContainText('Applied approximate voxel candidate');
 await page.locator('#restore').click();await expect(page.locator('#modelinfo')).not.toContainText('repair candidate');
});

test('Morph tool-only reference option is explicit and invalidates exports',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#mode').selectOption('morph');await page.locator('#morphReference').uncheck();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:100000});
 await expect(page.locator('#report')).toContainText('Explicitly omitted');
 await expect(page.getByRole('button',{name:'Download morph-silicone-reference.stl (reference only)',exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Download morph-base.stl',exact:true})).toBeVisible();
 await page.screenshot({path:'test-results/moldstudio-tool-only-morph.png'});
 await page.locator('#morphReference').check();await expect(page.locator('#exports')).toBeEmpty();
});

test('parting gizmo selection is exclusive with inspection movement and follows region count',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');
 await page.locator('#sampleAdapted').click();await expect(page.locator('#mode')).toHaveValue('adapted');
 await page.locator('#mode').selectOption('morph');await page.locator('#partingPanel summary').click();
 await page.locator('#siliconeCount').fill('4');await page.locator('#siliconeCount').blur();
 await expect(page.locator('#partingInfo')).toContainText('Plane 3:');
 await page.locator('#dragParting').check();await expect(page.locator('#dragPlane')).toBeEnabled();
 await page.locator('#dragPlane').selectOption('2');
 await page.locator('#moveEnabled').check();await expect(page.locator('#dragParting')).not.toBeChecked();
 await page.locator('#dragParting').check();await expect(page.locator('#moveEnabled')).not.toBeChecked();
 await page.locator('#siliconeCount').fill('2');await page.locator('#siliconeCount').blur();
 await expect(page.locator('#dragPlane')).toHaveValue('0');
 await expect(page.locator('#dragPlane option[value="2"]')).toHaveJSProperty('disabled',true);
 await page.locator('#showParting').uncheck();await expect(page.locator('#dragParting')).toBeDisabled();
 await expect(page.locator('#dragParting')).not.toBeChecked();expect(errors).toEqual([]);
});

test('quick release keeper option is visible only with sliding clips',async({page})=>{
 await page.goto('/');await page.locator('#sampleAdapted').click();await expect(page.locator('#mode')).toHaveValue('adapted');
 await page.locator('#mode').selectOption('morph');await expect(page.locator('#morphKeeperRow')).toBeHidden();
 await page.locator('#morphClips').check();await expect(page.locator('#morphKeeperRow')).toBeVisible();
 await page.locator('#morphClipKeepers').check();await expect(page.locator('#morphKeeperHint')).toBeVisible();
 await page.locator('#morphClips').uncheck();await expect(page.locator('#morphKeeperRow')).toBeHidden();
});

test('Morph base gasket settings appear and invalidate old exports',async({page})=>{
 await page.goto('/');await page.locator('#sampleAdapted').click();await expect(page.locator('#mode')).toHaveValue('adapted');
 await page.locator('#mode').selectOption('morph');await page.locator('#morphBasePanel summary').click();
 await expect(page.locator('#morphGasketFields')).toBeHidden();await page.locator('#morphBaseGasket').check();
 await expect(page.locator('#morphGasketFields')).toBeVisible();await page.locator('#wall').fill('3');
 await page.locator('#generate').click();await expect(page.locator('#report')).toContainText('Morph base gasket groove',{timeout:30000});
 await page.locator('#morphGasketWidth').fill('1.2');await page.locator('#morphGasketWidth').blur();
 await expect(page.locator('#exports')).toBeEmpty();
});

test('Morph seam gasket option requires enabled base groove in the UI',async({page})=>{
 await page.goto('/');await page.locator('#sampleAdapted').click();await expect(page.locator('#mode')).toHaveValue('adapted');
 await page.locator('#mode').selectOption('morph');await page.locator('#morphBasePanel summary').click();
 await expect(page.locator('#morphSeamGasket')).toBeHidden();await page.locator('#morphBaseGasket').check();
 await page.locator('#morphSeamGasket').check();await expect(page.locator('#morphSeamGasket')).toBeChecked();
 await page.locator('#morphBaseGasket').uncheck();await expect(page.locator('#morphSeamGasket')).not.toBeChecked();
 await expect(page.locator('#morphSeamGasket')).toBeHidden();
});

test('automatic vent controls replace manual settings only in split mode',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#mode').selectOption('split');await expect(page.locator('#autoVentPanel')).toBeVisible();
 await page.locator('#autoVents').check();await expect(page.locator('#ventX')).toBeHidden();await expect(page.locator('#autoVentFields')).toBeVisible();
 await page.locator('#generate').click();await expect(page.locator('#report')).toContainText('Automatic air vents',{timeout:30000});
 await page.locator('#autoVents').uncheck();await expect(page.locator('#ventX')).toBeVisible();await expect(page.locator('#exports')).toBeEmpty();
 await page.locator('#mode').selectOption('morph');await expect(page.locator('#autoVentPanel')).toBeHidden();
});

test('direction screening compares pull directions without changing generated exports',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 const count=await page.locator('#exports button').count();expect(count).toBeGreaterThan(0);
 await page.locator('#releasePanel summary').click();await page.locator('#analyzeRelease').click();
 await expect(page.locator('#releaseInfo')).toContainText('Occluded forward samples: 0 / 2',{timeout:30000});
 await page.locator('#releaseDirection').selectOption('-X');await expect(page.locator('#releaseInfo')).toBeEmpty();
 await page.locator('#analyzeRelease').click();await expect(page.locator('#releaseInfo')).toContainText('-X');
 await page.locator('#releaseDraft').fill('5');await page.locator('#releaseDraft').blur();await expect(page.locator('#releaseInfo')).toBeEmpty();
 await expect(page.locator('#exports button')).toHaveCount(count);
});

test('separate print bed package leaves original assembly download intact',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#mode').selectOption('box');await page.locator('#printBedPanel summary').click();
 await page.locator('#printBedEnabled').check();await page.locator('#printBedX').fill('60');
 await page.locator('#generate').click();await expect(page.locator('#report')).toContainText('Print-bed pieces',{timeout:30000});
 await expect(page.getByRole('button',{name:'Download assembly ZIP',exact:true})).toBeVisible();
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Download print-bed ZIP',exact:true}).click();
 expect((await download).suggestedFilename()).toMatch(/-print-bed\.zip$/);
 await page.locator('#printBedX').fill('65');await page.locator('#printBedX').blur();await expect(page.locator('#exports')).toBeEmpty();
});

test('print alignment dowel controls are opt-in and update report',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#mode').selectOption('box');await page.locator('#printBedPanel summary').click();await page.locator('#printBedEnabled').check();
 await expect(page.locator('#printConnectorFields')).toBeHidden();await page.locator('#printConnectors').check();await expect(page.locator('#printConnectorFields')).toBeVisible();
 await page.locator('#printBedX').fill('60');await page.locator('#generate').click();await expect(page.locator('#report')).toContainText('Alignment dowels',{timeout:30000});
 await expect(page.getByRole('button',{name:'Download print-bed ZIP',exact:true})).toBeVisible();
 await page.locator('#printBedX').fill('30');await page.locator('#printBedX').blur();
 await page.locator('#generate').click();await expect(page.locator('#report')).toContainText('Alignment dowels',{timeout:30000});
 const cuts=await page.locator('#report .stat').filter({hasText:'Print-bed cuts'}).innerText();
 const pins=await page.locator('#report .stat').filter({hasText:'Alignment dowels'}).innerText();
 const n=Number(cuts.match(/\d+/)?.[0]);expect(n).toBeGreaterThan(1);expect(Number(pins.match(/\d+/)?.[0])).toBe(2*n);
 await expect(page.getByRole('button',{name:'Download print-bed ZIP',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Download mold-box.stl',exact:true})).toBeVisible();
});

test('design undo redo restores settings, clears exports, branches and resets on import',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 const undo=page.locator('#undoDesign'),redo=page.locator('#redoDesign'),wall=page.locator('#wall');
 const initial=await wall.inputValue();await expect(undo).toBeDisabled();
 await wall.fill('5');await wall.blur();await expect(undo).toBeEnabled();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await undo.click();await expect(wall).toHaveValue(initial);await expect(page.locator('#exports')).toBeEmpty();await expect(redo).toBeEnabled();
 await redo.click();await expect(wall).toHaveValue('5');
 await page.locator('#unit').selectOption('cm');await undo.click();await expect(page.locator('#unit')).toHaveValue('mm');
 await redo.click();await expect(page.locator('#unit')).toHaveValue('cm');await undo.click();
 await wall.fill('6');await wall.blur();await expect(redo).toBeDisabled();
 await wall.fill('');await wall.blur();await undo.click();await expect(wall).toHaveValue('6');
 await page.locator('#mode').selectOption('morph');await undo.click();await expect(page.locator('#mode')).toHaveValue('box');
 await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');await expect(undo).toBeDisabled();await expect(redo).toBeDisabled();
});

test('Turkish language switches dynamically without changing mold settings or downloads',async({page})=>{
 await page.goto('/');await expect(page.locator('#language')).toHaveValue('en');
 await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#wall').fill('5');await page.locator('#wall').blur();
 await page.locator('#language').selectOption('tr');await expect(page.locator('html')).toHaveAttribute('lang','tr');
 await expect(page.locator('#generate')).toHaveText('Kalıp oluştur');await expect(page.locator('#wall')).toHaveValue('5');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Kalıp oluşturuldu',{timeout:30000});
 await expect(page.locator('#report')).toContainText('Silikon tahmini');
 await expect(page.getByRole('button',{name:'mold-box.stl indir',exact:true})).toBeVisible();
 await page.locator('#language').selectOption('en');await expect(page.locator('#generate')).toHaveText('Generate mold');
 await expect(page.getByRole('button',{name:'Download mold-box.stl',exact:true})).toBeVisible();await expect(page.locator('#wall')).toHaveValue('5');
 await page.locator('#language').selectOption('tr');await page.reload();await expect(page.locator('#language')).toHaveValue('tr');await expect(page.locator('#sample')).toHaveText('Örnek modeli dene');
});

test('workspace focus and quick navigation preserve generated mold and settings',async({page})=>{
 await page.setViewportSize({width:1440,height:900});await page.goto('/');
 await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#wall').fill('5');await page.locator('#wall').blur();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 const size=await page.locator('#viewport').boundingBox();expect(size.width).toBeGreaterThan(500);
 await page.locator('#focusWorkspace').click();await expect(page.locator('#designPanel')).toBeHidden();await expect(page.locator('#focusWorkspace')).toHaveAttribute('aria-expanded','false');
 expect((await page.locator('#viewport').boundingBox()).width).toBeGreaterThan(size.width);
 await expect(page.getByRole('button',{name:'Download assembly ZIP',exact:true})).toBeVisible();
 await page.locator('#focusWorkspace').click();await expect(page.locator('#designPanel')).toBeVisible();await expect(page.locator('#wall')).toHaveValue('5');
 await page.locator('[data-workspace-jump="moldAnchor"]').click();await expect(page.locator('#moldAnchor')).toBeFocused();
 await page.locator('#language').selectOption('tr');await expect(page.locator('#focusWorkspace')).toHaveText('Odak görünümü');
 await page.locator('#focusWorkspace').click();await expect(page.locator('#focusWorkspace')).toHaveText('Tasarım ayarlarını göster');
 await page.locator('#focusWorkspace').click();await page.screenshot({path:'test-results/moldstudio-workspace-desktop.png'});
});
test('narrow workspace has no horizontal page overflow and navigation remains usable',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await expect(page.locator('#viewport canvas')).toBeVisible();
 await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('[data-workspace-jump="moldAnchor"]').click();await expect(page.locator('#moldAnchor')).toBeFocused();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
 await page.locator('#focusWorkspace').click();await expect(page.locator('#designPanel')).toBeHidden();
 await page.locator('#focusWorkspace').click();await expect(page.locator('#designPanel')).toBeVisible();
 await page.screenshot({path:'test-results/moldstudio-workspace-mobile.png'});
});

test('local OBJ import confirms units and generates STL tooling',async({page})=>{
 await page.goto('/');
 await page.locator('#file').setInputFiles({name:'box.obj',mimeType:'text/plain',buffer:Buffer.from("v 0 0 0\nv 20 0 0\nv 20 30 0\nv 0 30 0\nv 0 0 40\nv 20 0 40\nv 20 30 40\nv 0 30 40\nf 4 3 2 1\nf 5 6 7 8\nf 1 2 6 5\nf 2 3 7 6\nf 3 4 8 7\nf 4 1 5 8\n")});
 await expect(page.locator('#modelinfo')).toContainText('12 triangles',{timeout:20000});
 await expect(page.locator('#generate')).toBeDisabled();await page.locator('#unit').selectOption('mm');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await expect(page.getByRole('button',{name:'Download mold-box.stl',exact:true})).toBeVisible();
});

test('tray purpose produces integral tool and separate silicone reference',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#purposeCards button[data-mode="tray"]').click();await expect(page.locator('#mode')).toHaveValue('tray');
 await expect(page.locator('#profileResolution')).toBeVisible();await expect(page.locator('#profileBolts')).toBeHidden();await expect(page.locator('#bottom')).toBeHidden();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await expect(page.locator('#report')).toContainText('Flat seating area');await expect(page.getByRole('button',{name:'Download tray-box.stl',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:/Download tray-silicone-reference.stl/})).toBeVisible();
 await page.locator('#language').selectOption('tr');await expect(page.locator('#report')).toContainText('Düz oturma alanı');
});

test('shrinkage controls update preview, export compensated model and invalidate stale results',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#shrinkagePanel summary').click();await page.locator('#siliconeShrinkPct').fill('1');await page.locator('#siliconeShrinkPct').blur();
 await page.locator('#castShrinkPct').fill('2');await page.locator('#castShrinkPct').blur();
 await expect(page.locator('#shrinkageInfo')).toContainText('1.03072');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await expect(page.locator('#report')).toContainText('Target product dimensions');await expect(page.locator('#report')).toContainText('1.03072');
 const d=page.waitForEvent('download');await page.getByRole('button',{name:'Download compensated model STL',exact:true}).click();expect((await d).suggestedFilename()).toBe('compensated-model.stl');
 await page.locator('#undoDesign').click();await expect(page.locator('#castShrinkPct')).toHaveValue('0');await expect(page.locator('#exports')).toBeEmpty();
 await page.locator('#mode').selectOption('split');await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Direct negatives require zero silicone shrinkage');
 await page.locator('#language').selectOption('tr');await expect(page.locator('#shrinkageInfo')).toContainText('silikon çekmesi sıfır');
});

test('adaptive filler is an optional vessel workflow with automatic radius',async({page})=>{
 await page.goto('/');await page.locator('#sampleVessel').click();await expect(page.locator('#mode')).toHaveValue('vessel');
 await page.locator('#fillerAdaptive').check();await expect(page.locator('#fillerAdaptiveFields')).toBeVisible();await expect(page.locator('#fillerRadius')).toBeHidden();await expect(page.locator('#fillerRadius')).toHaveValue('0');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});await expect(page.locator('#report')).toContainText('Adaptive filler bands');
 await expect(page.getByRole('button',{name:'Download vessel-filler-bridge.stl',exact:true})).toBeVisible();
 await page.locator('#fillerAdaptive').uncheck();await expect(page.locator('#fillerRadius')).toBeVisible();await expect(page.locator('#exports')).toBeEmpty();
});

test('optional integral vessel supports update report and invalidate exports',async({page})=>{
 await page.goto('/');await page.locator('#sampleVessel').click();await expect(page.locator('#mode')).toHaveValue('vessel');
 await page.locator('#vesselSupports').check();await expect(page.locator('#vesselSupportFields')).toBeVisible();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});await expect(page.locator('#report')).toContainText('Master support posts');
 await expect(page.getByRole('button',{name:'Download vessel-base.stl',exact:true})).toBeVisible();
 await page.locator('#vesselSupports').uncheck();await expect(page.locator('#vesselSupportFields')).toBeHidden();await expect(page.locator('#exports')).toBeEmpty();
});

test('optional tapered funnel controls and report are limited to split negatives',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#mode').selectOption('split');await expect(page.locator('#pourShapePanel')).toBeVisible();
 await expect(page.locator('#pourFunnelFields')).toBeHidden();await page.locator('#pourShape').selectOption('funnel');await expect(page.locator('#pourFunnelFields')).toBeVisible();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});await expect(page.locator('#report')).toContainText('Pour funnel opening');
 await page.locator('#pourShape').selectOption('straight');await expect(page.locator('#exports')).toBeEmpty();
 await page.locator('#mode').selectOption('box');await expect(page.locator('#pourShapePanel')).toBeHidden();
});

test('edited base requires fresh design confirmation before exports',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#mode').selectOption('profile');await page.locator('#baseEditPanel summary').click();await page.locator('#baseTabEnabled').check();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await expect(page.locator('#report')).toContainText('Edited base tab');await expect(page.locator('#editReview')).toBeVisible();await expect(page.locator('#exports')).toBeEmpty();
 await page.locator('#reviewBase').click();await expect(page.locator('#partSelect')).toHaveValue('2');
 await page.locator('#confirmEdit').click();await expect(page.getByRole('button',{name:'Download profile-base.stl',exact:true})).toBeVisible();
 await page.locator('#baseTabLength').fill('20');await page.locator('#baseTabLength').blur();await expect(page.locator('#exports')).toBeEmpty();
 await page.locator('#generate').click();await expect(page.locator('#editReview')).toBeVisible({timeout:30000});await expect(page.locator('#exports')).toBeEmpty();
});

test('SVG imports local filled geometry at chosen millimetre dimensions and rejects external content',async({page})=>{
 await page.goto('/');await page.locator('#svgImportPanel summary').click();await page.locator('#svgWidth').fill('60');await page.locator('#svgThickness').fill('3');
 const valid='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 10"><path fill-rule="evenodd" d="M0 0 H20 V10 H0 Z M5 2 H15 V8 H5 Z"/></svg>';
 await page.locator('#file').setInputFiles({name:'logo.svg',mimeType:'image/svg+xml',buffer:Buffer.from(valid)});
 await expect(page.locator('#status')).toContainText('Model loaded',{timeout:30000});
 await expect(page.locator('#unit')).toHaveValue('mm');await expect(page.locator('#sizeinfo')).toContainText('60.00 × 30.00 × 3.00 mm');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await expect(page.getByRole('button',{name:'Download mold-box.stl',exact:true})).toBeVisible();
 const invalid='<svg xmlns="http://www.w3.org/2000/svg"><image href="https://example.invalid/a.png" width="10" height="10"/></svg>';
 await page.locator('#file').setInputFiles({name:'invalid.svg',mimeType:'image/svg+xml',buffer:Buffer.from(invalid)});
 await expect(page.locator('#status')).toContainText('Unsupported');await expect(page.locator('#exports')).toBeEmpty();
});

test('logo marking is previewed before explicit apply and original can be restored',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await page.locator('#brandingPanel summary').click();const svg='<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="M0 0 H20 V10 H0 Z M5 2 H15 V8 H5 Z"/></svg>';
 await page.locator('#brandFile').setInputFiles({name:'logo.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg)});
 await expect(page.locator('#status')).toContainText('Logo marking candidate ready',{timeout:30000});
 await expect(page.getByRole('button',{name:'Download mold-box.stl',exact:true})).toBeVisible();
 await page.locator('#brandCompare').click();await expect(page.locator('#status')).toContainText('Showing marked model preview');
 await page.locator('#brandApply').click();await expect(page.locator('#status')).toContainText('Logo marking applied');
 await expect(page.locator('#exports')).toBeEmpty();await expect(page.locator('#sizeinfo')).toContainText('66.00 mm');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await page.locator('#restore').click();await expect(page.locator('#sizeinfo')).toContainText('65.00 mm');await expect(page.locator('#exports')).toBeEmpty();
});

test('multi-cavity grid generation reports count and exports separate master layout',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#multiEnabled').check();await expect(page.locator('#multiFields')).toBeVisible();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await expect(page.locator('#report')).toContainText('Master copies');await expect(page.locator('#report')).toContainText('Silicone per product');
 const d=page.waitForEvent('download');await page.getByRole('button',{name:'Download master layout STL',exact:true}).click();expect((await d).suggestedFilename()).toBe('master-layout.stl');
 await page.locator('#multiEnabled').uncheck();await expect(page.locator('#exports')).toBeEmpty();await expect(page.locator('#multiFields')).toBeHidden();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});await expect(page.getByRole('button',{name:'Download master layout STL',exact:true})).toHaveCount(0);
});

test('fixed reusable box reports fill depth and rejects oversized models',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#reusePanel summary').click();await page.locator('#reuseBox').check();await expect(page.locator('#reuseFields')).toBeVisible();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await expect(page.locator('#report')).toContainText('Fill depth from floor');await expect(page.locator('#report')).toContainText('RECT:100x100x80:W3:F3');
 await page.locator('#reuseHeight').fill('40');await page.locator('#reuseHeight').blur();await expect(page.locator('#exports')).toBeEmpty();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('do not fit the reusable box',{timeout:30000});
});

test('two surface picks measure model in millimetres and preserve generated exports',async({page})=>{
 await page.goto('/');await expect(page.locator('#measureToggle')).toBeDisabled();
 await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await page.locator('#showMold').uncheck();await page.locator('[data-view="top"]').click();
 await page.locator('#measureToggle').click();await expect(page.locator('#measureInfo')).toContainText('Select the first');
 const canvas=page.locator('#viewport canvas');
 const pick=async sign=>{
   // The measurement status adds a row and can resize/reposition the canvas.
   // Resolve the actual current hit target before every real pointer pick.
   await canvas.scrollIntoViewIfNeeded();
   const b=await canvas.boundingBox();
   expect(b).not.toBeNull();expect(b.height).toBeGreaterThanOrEqual(200);
   const p={x:b.width/2+sign*Math.min(b.width,b.height)*.035,y:b.height/2};
   await canvas.click({position:p});
 };
 const fitPanel=page.locator('#fitPanel');
 const panelBox=await fitPanel.boundingBox();
 expect(panelBox.height).toBeLessThan(80); // collapsed fit panel must not consume the flexible viewport row
 await pick(-1);
 await expect(page.locator('#measureInfo')).toContainText('Select the second');
 await pick(1);
 await expect(page.locator('#measureInfo')).toContainText('Distance:');
 const value=await page.locator('#measureInfo').textContent(),match=value.match(/Distance: ([\d.]+) mm/);
 expect(Number(match[1])).toBeGreaterThan(0);expect(Number(match[1])).toBeLessThan(50);
 expect(value).toMatch(/ΔZ -?0\.00 mm/);
 await page.locator('#language').selectOption('tr');await expect(page.locator('#measureInfo')).toContainText('Mesafe:');
 await page.locator('#language').selectOption('en');
 await expect(page.getByRole('button',{name:'Download mold-box.stl',exact:true})).toBeVisible();
 await page.locator('#sectionEnabled').check();await expect(page.locator('#measureToggle')).toBeDisabled();await expect(page.locator('#measureInfo')).toBeHidden();
 await page.locator('#sectionEnabled').uncheck();await expect(page.locator('#measureToggle')).toBeEnabled();
 await page.locator('#measureToggle').click();await page.locator('#moveEnabled').check();await expect(page.locator('#measureToggle')).toHaveAttribute('aria-pressed','false');
});

test('mother mold creates rigid support only and reports silicone reference dimensions',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#purposeCards button[data-mode="mother"]').click();await expect(page.locator('#mode')).toHaveValue('mother');
 await expect(page.locator('#motherFields')).toBeVisible();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await expect(page.locator('#report')).toContainText('Silicone reference dimensions');
 for(const name of ['mother-shell-left','mother-shell-right','mother-base'])await expect(page.getByRole('button',{name:'Download '+name+'.stl',exact:true})).toBeVisible();
 await page.locator('#motherGap').fill('1');await page.locator('#motherGap').blur();await expect(page.locator('#exports')).toBeEmpty();
});

test('mother mold fixture controls build matched fastening ears and invalidate previous exports',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#mode').selectOption('mother');await page.locator('#motherFixtures').check();await expect(page.locator('#fixtureFields')).toBeVisible();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await expect(page.locator('#report')).toContainText('Seam bolt connections');await expect(page.locator('#report')).toContainText('Ø4.50 mm');
 await expect(page.getByRole('button',{name:'Download mother-shell-left.stl',exact:true})).toBeVisible();
 await page.locator('#motherFixtures').uncheck();await expect(page.locator('#fixtureFields')).toBeHidden();await expect(page.locator('#exports')).toBeEmpty();
});

test('ceramic workflow separates plaster references from printable frame',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#mode').selectOption('ceramic');await expect(page.locator('#ceramicFields')).toBeVisible();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await expect(page.locator('#report')).toContainText('Mixed plaster volume');
 await expect(page.getByRole('button',{name:'Download ceramic-base.stl',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Download plaster-half-left.stl (reference only)',exact:true})).toBeVisible();
 await page.locator('#partSelect').selectOption('silicone');await expect(page.locator('#partSelect option:checked')).toHaveText('All plaster references');
 await page.locator('#ceramicInletY').fill('499');await page.locator('#ceramicInletY').blur();await expect(page.locator('#exports')).toBeEmpty();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('surrounding stock',{timeout:30000});
});

test('thin skin reports thickness and exports tool and reference separately',async({page})=>{
 await page.goto('/');await page.locator('#sampleAdapted').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#mode').selectOption('skin');await expect(page.locator('#skinFields')).toBeVisible();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await expect(page.locator('#report')).toContainText('Nominal skin thickness');await expect(page.locator('#report')).toContainText('Silicone saving vs box');
 await expect(page.getByRole('button',{name:'Download skin-shell-left.stl',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Download skin-silicone-reference.stl (reference only)',exact:true})).toBeVisible();
 await page.locator('#skinInlet').fill('2');await page.locator('#skinInlet').blur();await expect(page.locator('#exports')).toBeEmpty();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('half the nominal silicone thickness',{timeout:30000});
});

test('section contour calculates physical area, preserves exports and clears stale overlay',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await page.locator('#sectionEnabled').check();await expect(page.locator('#sectionContours')).toBeDisabled();
 await page.locator('#showMold').uncheck();await expect(page.locator('#sectionContours')).toBeEnabled();
 await page.locator('#sectionContours').click();await expect(page.locator('#sectionContourInfo')).toContainText('Section area: 2000.00 mm²');
 await expect(page.locator('#sectionContourInfo')).toContainText('Perimeter: 180.00 mm');
 await page.locator('#language').selectOption('tr');await expect(page.locator('#sectionContourInfo')).toContainText('Kesit alanı:');
 await page.locator('#language').selectOption('en');
 await expect(page.getByRole('button',{name:'Download mold-box.stl',exact:true})).toBeVisible();
 await page.locator('#sectionPosition').fill('100');await expect(page.locator('#sectionContourInfo')).toBeHidden();
 await page.locator('#sectionContours').click();await expect(page.locator('#sectionContourInfo')).toContainText('area unavailable');
 await page.locator('#sectionEnabled').uncheck();await expect(page.locator('#sectionContourInfo')).toBeHidden();await expect(page.locator('#sectionContours')).toBeDisabled();
});

test('thickness screening measures one visible part and preserves mold exports',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await expect(page.locator('#analyzeThickness')).toBeDisabled();
 await page.locator('#showMold').uncheck();await expect(page.locator('#analyzeThickness')).toBeEnabled();
 await page.locator('#analyzeThickness').click();await expect(page.locator('#thicknessInfo')).toContainText('Min 65.00 mm',{timeout:30000});
 await expect(page.locator('#thicknessInfo')).toContainText('Thin 0 /');
 await page.locator('#language').selectOption('tr');await expect(page.locator('#thicknessInfo')).toContainText('Örneklenen malzeme aralıkları:');
 await page.locator('#language').selectOption('en');
 await expect(page.getByRole('button',{name:'Download mold-box.stl',exact:true})).toBeVisible();
 await page.locator('#sectionEnabled').check();await expect(page.locator('#thicknessInfo')).toBeHidden();await expect(page.locator('#analyzeThickness')).toBeDisabled();
});

test('part fit analysis reports overlap and clearance without changing exports',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await page.locator('#fitPanel summary').click();await expect(page.locator('#fitA')).toHaveValue('master');await expect(page.locator('#fitB')).toHaveValue('0');
 const panel=await page.locator('#fitPanel').boundingBox(),canvas=await page.locator('#viewport canvas').boundingBox();
 expect(panel.y+panel.height).toBeLessThanOrEqual(canvas.y+1);
 await expect(page.locator('#analyzeFit')).toBeInViewport();
 await page.locator('#analyzeFit').click();await expect(page.locator('#fitInfo')).toContainText('Overlap: 0.0000 mm³',{timeout:30000});
 await expect(page.locator('#fitInfo')).toContainText('Sampled surface upper bound:');
 await expect(page.locator('#fitInfo')).toContainText('Refined lower bound:');
 await page.locator('#language').selectOption('tr');await expect(page.locator('#fitInfo')).toContainText('Çakışma:');
 await page.locator('#language').selectOption('en');
 await expect(page.getByRole('button',{name:'Download mold-box.stl',exact:true})).toBeVisible();
 await page.locator('#fitB').selectOption('master');await expect(page.locator('#fitInfo')).toBeHidden();await expect(page.locator('#analyzeFit')).toBeDisabled();
 await page.locator('#fitB').selectOption('0');await page.locator('#explode').check();await expect(page.locator('#analyzeFit')).toBeDisabled();
});

test('independent parting angles preview and generate nonparallel silicone regions',async({page})=>{
 test.setTimeout(180000);await page.goto('/');await page.locator('#sampleAdapted').click();await expect(page.locator('#mode')).toHaveValue('adapted');
 await page.locator('#mode').selectOption('morph');await page.locator('#partingPanel summary').click();await page.locator('#siliconeCount').fill('3');await page.locator('#siliconeCount').blur();
 await page.locator('#siliconePlane1Angle').fill('2');await page.locator('#siliconePlane1Angle').blur();
 await page.locator('#siliconePlane2Angle').fill('-2');await page.locator('#siliconePlane2Angle').blur();
 await expect(page.locator('#partingInfo')).toContainText('N @ 2.0°');
 await expect(page.locator('#partingInfo')).toContainText('N @ -2.0°');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
 await expect(page.locator('#report')).toContainText('N@2.0°');await expect(page.locator('#report')).toContainText('N@-2.0°');
 await expect(page.getByRole('button',{name:'Download morph-silicone-region-3.stl (reference only)',exact:true})).toBeVisible();
});

test('Morph base alignment controls generate removable pins and invalidate exports',async({page})=>{
 await page.goto('/');await page.locator('#sampleAdapted').click();await expect(page.locator('#mode')).toHaveValue('adapted');
 await page.locator('#mode').selectOption('morph');await page.locator('#wall').fill('6');await page.locator('#floor').fill('4');
 await page.locator('#morphBasePanel summary').click();await page.locator('#morphBaseAlignment').check();
 await expect(page.locator('#morphAlignFields')).toBeVisible();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:60000});
 await expect(page.locator('#report')).toContainText('Morph base alignment dowels');
 for(const side of ['left','right'])for(const i of [1,2])await expect(page.getByRole('button',{name:'Download morph-base-dowel-'+side+'-'+i+'.stl',exact:true})).toBeVisible();
 await page.locator('#morphAlignDepth').fill('2');await page.locator('#morphAlignDepth').blur();await expect(page.locator('#exports')).toBeEmpty();
});

test('Morph base locks export separate horizontal pins and invalidate on settings change',async({page})=>{
 await page.goto('/');await page.locator('#sampleAdapted').click();await expect(page.locator('#mode')).toHaveValue('adapted');
 await page.locator('#mode').selectOption('morph');await page.locator('#wall').fill('5');await page.locator('#floor').fill('4');
 await page.locator('#morphBasePanel summary').click();await page.locator('#morphBaseLock').check();
 await expect(page.locator('#morphLockFields')).toBeVisible();
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:60000});
 await expect(page.locator('#report')).toContainText('Morph base lock pins');
 for(const side of ['left','right'])await expect(page.getByRole('button',{name:'Download morph-base-lock-'+side+'.stl',exact:true})).toBeVisible();
 await page.locator('#morphLockFit').fill('.3');await page.locator('#morphLockFit').blur();await expect(page.locator('#exports')).toBeEmpty();
});

test('advanced pour and spread vent options update split negative exports',async({page})=>{
 await page.goto('/');await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 await page.locator('#mode').selectOption('split');await page.locator('#pourShape').selectOption('angled');
 await expect(page.locator('#pourAngleFields')).toBeVisible();await page.locator('#pourOffsetX').fill('2');
 await page.locator('#autoVents').check();await page.locator('#autoVentStrategy').selectOption('spread');await page.locator('#autoVentGrid').selectOption('49');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:60000});
 await expect(page.locator('#report')).toContainText('Angled pour outlet');await expect(page.locator('#report')).toContainText('Nearby sampled high points');
 await page.locator('#secondPour').check();await expect(page.locator('#secondPourFields')).toBeVisible();await expect(page.locator('#exports')).toBeEmpty();
});
