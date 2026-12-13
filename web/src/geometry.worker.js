import Module from 'manifold-3d';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import {inspect} from './geometry.js';
import {repairForMold} from './automatic-repair.js';
import {importParts,automaticMold} from './automatic-mold.js';
let kernel;
const getKernel=()=>kernel??=Module({locateFile:()=>wasmUrl}).then(w=>{w.setup();return w;});
self.onmessage=async({data:{id,action,raw,input}})=>{
 try{
   let result,transfer=[];
   if(action==='import'){result=importParts(raw);transfer=result.map(p=>p.positions.buffer);}
   else if(action==='repair'){result=repairForMold(await getKernel(),raw);if(result.positions)transfer=[result.positions.buffer];}
   else if(action==='inspect'){result=inspect(raw);}
   else if(action==='generate'){result=automaticMold(await getKernel(),raw,input);transfer=[result.master.buffer,...result.parts.map(p=>p.positions.buffer)];}
   else throw Error('Unknown operation.');
   self.postMessage({id,ok:true,result},transfer);
 }catch(e){self.postMessage({id,ok:false,error:String(e?.message||e)});}
};
