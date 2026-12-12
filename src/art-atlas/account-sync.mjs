import {accountSaveTypes} from './account-storage.mjs';

const key = kind => 'art-atlas-linked-v1:'+kind;
const sameVersion = (a,b) => a?.revision === b?.revision && a?.updated_at === b?.updated_at;
const fingerprint = async snapshot => {
  const hash = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(snapshot)));
  return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
};
// Postgres may reorder object keys in older uncompressed saves.
function equivalent(a,b) {
  if (a===b) return true;
  if (!a || !b || typeof a!=='object' || typeof b!=='object' || Array.isArray(a)!==Array.isArray(b)) return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length && keys.every(k=>Object.hasOwn(b,k) && equivalent(a[k],b[k]));
}

export function createSync({database,device,storage=localStorage,active,locks=globalThis.navigator?.locks}) {
  const pending=new Map();
  function run(kind,task) {
    if (locks) return locks.request(key(kind),task);
    const next=(pending.get(kind)||Promise.resolve()).then(task,task);
    pending.set(kind,next);
    return next;
  }
  const read = kind => JSON.parse(storage.getItem(key(kind)) || 'null');
  const mark = (kind,state) => storage.setItem(key(kind),JSON.stringify(state));
  function remember(owner,kind,row,digest) {
    mark(kind,{owner,revision:row.revision,updated_at:row.updated_at,digest});
  }
  async function bind(owner,kind,row,snapshot) {
    remember(owner,kind,row,await fingerprint(snapshot));
  }
  const pause = (owner,kind) => mark(kind,{owner,paused:true});

  async function upload(owner,kind,verify=false) {
    return run(kind,async ()=>{
      const current=()=>active()===owner;
      if (!owner || !current()) return 'inactive';
      const prior=read(kind);
      const local=await device.capture(kind,!!prior?.revision && prior.owner===owner);
      if (!local || !current()) return 'idle';
      if (prior && (prior.owner!==owner || prior.paused)) return 'paused';
      // Claim a new device copy before anything goes over the network.
      if (!prior) mark(kind,{owner});
      const digest=await fingerprint(local);
      if (!current()) return 'inactive';
      if (prior?.digest===digest && !verify) return 'saved';
      if (verify || !prior?.revision) {
        const remote=(await database.list(owner)).find(row=>row.kind===kind);
        if (!current()) return 'inactive';
        if (remote && !sameVersion(remote,prior)) {
          const copy=await database.open(owner,kind,remote.revision);
          if (!current()) return 'inactive';
          if (!equivalent(local,copy)) return 'conflict';
          remember(owner,kind,remote,digest);
          return 'saved';
        }
        if (!remote && prior?.revision) return 'conflict';
        if (prior?.digest===digest) return 'saved';
      }
      if (!current()) return 'inactive';
      const row=await database.save(owner,kind,local,prior?.revision??null,prior?.updated_at,current);
      // Only acknowledge the bytes sent. A newer edit remains eligible.
      if (current()) remember(owner,kind,row,digest);
      return 'saved';
    });
  }
  return {run,bind,pause,upload};
}

// Keep only the newest committed device state. Loading the next page also
// reconciles drafts whose timers were interrupted by navigation.
export function startUploads({client,database,device,onStatus=()=>{},onSettled=()=>{},delay=1800}) {
  let owner=null, generation=0;
  const timers=new Map(), failures=new Map(), states=new Map();
  const sync=createSync({database,device,active:()=>owner});
  const announce=(kind,state)=>{
    states.set(kind,state);
    onStatus(owner,new Map(states));
  };
  function schedule(kind,wait=delay,verify=false) {
    if (!owner) return;
    const token=generation, id=owner;
    clearTimeout(timers.get(kind));
    announce(kind,'waiting');
    timers.set(kind,setTimeout(async ()=>{
      timers.delete(kind);
      if (generation!==token) return;
      let state;
      try { state=await sync.upload(id,kind,verify); }
      catch (error) { state=error.conflict?'conflict':'retry'; }
      if (token!==generation || timers.has(kind)) return;
      if (state==='retry') {
        const n=(failures.get(kind)||0)+1;
        failures.set(kind,n);
        schedule(kind,Math.min(120000,3000*2**Math.min(n,6)),true);
      } else failures.delete(kind);
      announce(kind,state);
      if (![...states.values()].includes('waiting')) onSettled(id,new Map(states));
    },wait));
  }
  const refresh=()=>accountSaveTypes.forEach(type=>schedule(type.id,0,true));
  client.auth.onAuthStateChange((event,session)=>{
    const next=session?.user?.id||null;
    if (next===owner) return;
    owner=next;
    generation++;
    timers.forEach(timer=>clearTimeout(timer));
    timers.clear(); states.clear(); failures.clear();
    onStatus(owner,new Map());
    if (owner) refresh();
  });
  function changed(k) {
    const type=accountSaveTypes.find(t=>t.key===k);
    if (type) schedule(type.id,delay,states.get(type.id)==='conflict'||states.get(type.id)==='retry');
  }
  window.addEventListener('atlas-committed',e=>changed(e.detail));
  window.addEventListener('storage',e=>changed(e.key));
  window.addEventListener('online',refresh);
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh();});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) for(const kind of timers.keys()) schedule(kind,0);
  });
  return {...sync,refresh};
}
