// Small, session-only history of validated design settings. No meshes,
// generated parts or camera state are retained. The caller owns validation.
export function designHistory(limit=50){
 if(!Number.isInteger(limit)||limit<2||limit>200)throw Error('Invalid design history limit.');
 let entries=[],index=-1;
 const copy=s=>s?{unit:s.unit,settings:{...s.settings}}:null;
 const key=s=>s?JSON.stringify([s.unit,Object.keys(s.settings).sort().map(k=>[k,s.settings[k]])]):null;
 const current=()=>copy(entries[index]);
 const matches=s=>index>=0&&key(s)===key(entries[index]);
 return {
   current,matches,
   get canUndo(){return index>0;},
   get canRedo(){return index>=0&&index<entries.length-1;},
   get length(){return entries.length;},
   get index(){return index;},
   reset(s=null){entries=s?[copy(s)]:[];index=entries.length-1;return current();},
   record(s){
     if(!s||matches(s))return false;
     entries.splice(index+1);
     entries.push(copy(s));
     if(entries.length>limit)entries.shift();
     index=entries.length-1;return true;
   },
   undo(){if(index<=0)return null;index--;return current();},
   redo(){if(index<0||index>=entries.length-1)return null;index++;return current();}
 };
}
