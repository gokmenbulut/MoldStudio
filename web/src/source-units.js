// STL has no standard embedded units. Persist only a confirmed unit for the
// exact file content, locally; never infer units from the size or file name.
export const sourceUnits=['mm','cm','in','m'];
export async function fileUnitKey(buffer,cryptoProvider=globalThis.crypto){
  try{
    if(!cryptoProvider?.subtle)return null;
    const digest=new Uint8Array(await cryptoProvider.subtle.digest('SHA-256',buffer));
    return 'moldstudio:stl-unit:v1:'+Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('');
  }catch{return null;}
}
export function readUnit(key,storage){
  if(!key)return '';
  try{const unit=storage?.getItem(key);return sourceUnits.includes(unit)?unit:'';}catch{return '';}
}
export function saveUnit(key,unit,storage){
  if(!key)return false;
  try{
    if(sourceUnits.includes(unit))storage.setItem(key,unit);
    else storage.removeItem(key);
    return true;
  }catch{return false;}
}
export function requireUnit(unit){
  if(!sourceUnits.includes(unit))throw Error('Confirm the STL source unit before generating or saving.');
  return unit;
}
