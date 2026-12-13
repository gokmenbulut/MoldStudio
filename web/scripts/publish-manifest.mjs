// Generate an auditable publish-only file inventory, without creating an archive.
// Uses only Node built-ins and verifies the actual files after writing.
import {readFile,readdir,writeFile,stat} from 'node:fs/promises';
import {resolve,relative,join,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const web=resolve(fileURLToPath(new URL('..',import.meta.url)));
const root=resolve(process.argv[2]||join(web,'../publish'));
const filename='publish-manifest.json';
const version=JSON.parse(await readFile(join(web,'package.json'),'utf8')).version;
const commit=process.env.GITHUB_SHA||execFileSync('git',['rev-parse','HEAD'],{cwd:web,encoding:'utf8'}).trim();
if(!/^[a-f0-9]{40}$/i.test(commit))throw Error('Missing source commit identity.');
const files=[];
async function walk(dir){
 for(const e of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name,'en'))){
   const abs=join(dir,e.name),name=relative(root,abs).split(sep).join('/');
   if(name===filename)continue;
   if(e.isDirectory())await walk(abs);
   else if(e.isFile()){
     const bytes=await readFile(abs);
     files.push({path:name,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
   }else throw Error('Unexpected non-file publish entry: '+name);
 }
}
for(const name of ['web.config','MoldStudio.Web.dll','MoldStudio.Web.runtimeconfig.json','appsettings.json'])if(!(await stat(join(root,name))).isFile())throw Error('Missing '+name);
await walk(root);
files.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
if(!files.some(f=>/^wwwroot\/studio\/assets\/.*\.wasm$/.test(f.path)))throw Error('WASM publish asset missing.');
const manifest={application:'MoldStudio',version,sourceCommit:commit,algorithm:'SHA-256',files};
await writeFile(join(root,filename),JSON.stringify(manifest,null,2)+'\n');
for(const f of files){const bytes=await readFile(join(root,f.path));if(bytes.length!==f.bytes||createHash('sha256').update(bytes).digest('hex')!==f.sha256)throw Error('Publish changed: '+f.path);}
console.log('PUBLISH MANIFEST PASS: '+version+' '+commit+' ('+files.length+' files)');
