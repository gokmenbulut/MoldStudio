import Module from 'manifold-3d';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import {inspect,settings,transform,toSolid,generateBox,negative} from './geometry.js';
let kernel;
async function getKernel(){if(!kernel)kernel=Module({locateFile:()=>wasmUrl}).then(w=>{w.setup();return w;});return kernel;}
self.onmessage=async({data})=>{
  const {id,action,raw,input}=data;
  try{
    let result;
    if(action==='inspect'){result={report:inspect(raw)};}
    else{
      const s=settings(input);
      if(s.mode==='box'){
        let volume=null;
        if(!s.envelope){
          const p=transform(raw,s),q=inspect(p);
          if(!q.closed)throw Error('STL is not a closed solid. Enable envelope-only to create a box without a volume estimate.');
          const solid=toSolid(await getKernel(),p);
          try{volume=solid.volume()/1000;}finally{solid.delete();}
        }
        result=generateBox(raw,s,volume);
      }else result=negative(await getKernel(),raw,s);
    }
    const transfer=result.parts?[result.master.buffer,...result.parts.map(p=>p.positions.buffer)]:[];
    self.postMessage({id,ok:true,result},transfer);
  }catch(e){self.postMessage({id,ok:false,error:String(e?.message||e)});}
};
