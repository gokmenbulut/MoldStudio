import Module from 'manifold-3d';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import {inspect} from './geometry.js';
import {suggestRepair} from './repair-assistant.js';
import {importParts,automaticMold} from './automatic-mold.js';
let kernel;
const getKernel=()=>kernel??=Module({locateFile:()=>wasmUrl}).then(w=>{w.setup();return w;});
self.onmessage=async({data:{id,action,raw}})=>{
 try{
   let result,transfer=[];
   if(action==='import'){result=importParts(raw);transfer=result.map(p=>p.positions.buffer);}
   else if(action==='repair'){result=suggestRepair(raw,raw,1,await getKernel());if(result.positions)transfer=[result.positions.buffer];}
   else if(action==='inspect'){result=inspect(raw);}
   else if(action==='generate'){result=automaticMold(await getKernel(),raw);transfer=[result.master.buffer,...result.parts.map(p=>p.positions.buffer)];}
   else throw Error('Unknown operation.');
   self.postMessage({id,ok:true,result},transfer);
 }catch(e){self.postMessage({id,ok:false,error:String(e?.message||e)});}
};
