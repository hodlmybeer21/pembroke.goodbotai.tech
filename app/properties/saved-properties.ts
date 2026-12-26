const key='pembroke.saved-properties.v1';
type Access = () => Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const local = () => window.localStorage;

export function readSaved(access:Access=local):string[]|null {
  try {
    const ids:unknown=JSON.parse(access().getItem(key)??'[]');
    if(!Array.isArray(ids)||!ids.every(id=>typeof id==='string' && id.trim())) return null;
    return [...new Set<string>(ids)];
  } catch { return null; }
}

export function writeSaved(access:Access,ids:string[]) {
  try {
    if(ids.length) access().setItem(key,JSON.stringify([...new Set(ids)]));
    else access().removeItem(key);
    return true;
  } catch { return false; }
}
