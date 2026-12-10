// Turn the canonical Vite workspace into a real compiled MVC Razor view.
// Vite remains usable as a standalone fallback; no duplicated editable markup.
import {readFile,mkdir,rm,cp,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const web=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const server=resolve(web,'../server/MoldStudio.Web');
const html=await readFile(resolve(web,'dist/index.html'),'utf8');
const pkg=JSON.parse(await readFile(resolve(web,'package.json'),'utf8'));
const project=await readFile(resolve(server,'MoldStudio.Web.csproj'),'utf8');
if(!project.includes('<Version>'+pkg.version+'</Version>'))throw Error('MVC and frontend version mismatch.');
const body=html.match(/<body>([\s\S]*?)<\/body>/i)?.[1];
if(!body)throw Error('Vite output is missing body.');
const scripts=[...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>\s*<\/script>/gi)].map(x=>x[1]);
const styles=[...html.matchAll(/<link\b[^>]*\bhref="([^"]+)"[^>]*>/gi)].map(x=>x[1]).filter(x=>x.endsWith('.css'));
const asset=p=>{const normalized=p.replace(/^\.\//,'').replace(/^\//,'');if(!/^assets\/[a-zA-Z0-9._-]+$/.test(normalized))throw Error('Unexpected Vite asset: '+p);return '~/studio/'+normalized;};
if(!scripts.length||!styles.length)throw Error('Missing compiled script or stylesheet.');
let markup=body.replace(/<script\b[^>]*\bsrc="[^"]+"[^>]*>\s*<\/script>/gi,'').replace(/@/g,'@@');
markup=markup.replace('href="./"','href="@Url.Content("~/")"').replace('Web '+pkg.version,'Web @Model.Version');
const razor=[
'@model MoldStudio.Web.ViewModels.WorkspaceViewModel',
'@{ ViewData["Title"] = "MoldStudio — Mold design workspace"; Layout = "_Layout"; }',
'@section Styles {',
...styles.map(p=>'    <link rel="stylesheet" href="@Url.Content("'+asset(p)+'")" />'),
'}',markup,'@section Scripts {',
...scripts.map(p=>'    <script type="module" src="@Url.Content("'+asset(p)+'")"></script>'),'}',''
].join('\n');
const dest=resolve(server,'wwwroot/studio/assets');
await rm(dest,{recursive:true,force:true});
await mkdir(dirname(dest),{recursive:true});
await cp(resolve(web,'dist/assets'),dest,{recursive:true});
await mkdir(resolve(server,'Views/Home'),{recursive:true});
await writeFile(resolve(server,'Views/Home/Index.cshtml'),razor);
console.log('Prepared MVC Razor workspace and Vite assets:',pkg.version);
