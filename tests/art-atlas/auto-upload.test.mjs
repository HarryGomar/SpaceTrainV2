import test from 'node:test';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {createSync,startUploads} from '../../src/art-atlas/account-sync.mjs';
import {createAccountDatabase} from '../../src/art-atlas/account-database.mjs';
import {pack,unpack} from '../../src/art-atlas/account-codec.mjs';
import {ACCOUNT_SAVE_FORMAT,accountSaveTypes} from '../../src/art-atlas/account-storage.mjs';
import {committed} from '../../public/art-atlas/commit-event.mjs';
import {prepareJourneySession} from '../../public/art-atlas/deep-study.mjs';
import catalogue from '../../public/art-atlas/artworks.json' with {type:'json'};

function fixture(){
  const map=new Map();
  const storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
  const state={owner:'a',local:{id:1},remote:null,writes:0};
  const device={async capture(kind){return kind==='collection'?state.local:null;}};
  const database={
    async list(){return state.remote?[state.remote]:[];},
    async open(){return state.remote.copy;},
    async save(owner,kind,copy,revision,stamp) {
      if(revision!==(state.remote?.revision??null)||stamp!==state.remote?.updated_at)throw Object.assign(Error('conflict'),{conflict:true});
      state.writes++;
      return state.remote={kind,owner,revision:state.writes,updated_at:'time'+state.writes,copy};
    }
  };
  const sync=createSync({storage,device,database,active:()=>state.owner});
  return {state,storage,device,database,sync,send:(verify=false)=>sync.upload(state.owner,'collection',verify)};
}
test('Automatic backups skip guests, unchanged, empty, switched-owner and manually deleted copies',async()=>{
  const {state,sync,send}=fixture();
  state.owner=null;assert.equal(await send(),'inactive');
  state.owner='a';assert.equal(await send(),'saved');
  await send();assert.equal(state.writes,1);
  state.local={id:2};await send();assert.equal(state.remote.copy.id,2);
  state.owner='b';assert.equal(await send(),'paused');
  state.owner='a';state.local=null;assert.equal(await send(),'idle');
  state.local={id:3};state.remote=null;
  assert.equal(await send(true),'conflict');
  sync.pause('a','collection');assert.equal(await send(),'paused');
  assert.equal(state.writes,2);
});

test('Different cloud copies require a decision. Matching restores bind revisions and a stale edit cannot replace a remote update',async()=>{
  const {state,send}=fixture();
  state.remote={kind:'collection',copy:{id:5},revision:9,updated_at:'r9'};
  assert.equal(await send(),'conflict');
  state.local={id:5};
  assert.equal(await send(),'saved');
  assert.equal(state.writes,0);
  state.remote.revision++;
  state.local={id:6};
  await assert.rejects(send(),/conflict/);
  assert.equal(await send(true),'conflict');
  assert.equal(state.remote.copy.id,5);
});

test('A sign-out during capture cancels the upload and an interrupted delivery can be acknowledged by content',async()=>{
  const {state,database,device,send}=fixture();
  const capture=device.capture;
  device.capture=()=>{state.owner=null;return {id:1};};
  assert.equal(await send(),'idle');assert.equal(state.writes,0);
  device.capture=capture;state.owner='a';
  const save=database.save;
  database.save=async(...args)=>{await save(...args);throw Error('interrupted');};
  await assert.rejects(send(),/interrupted/);
  assert.equal(await send(true),'saved');assert.equal(state.writes,1);
});

test('A Google session starts backups, batches rapid commits, and cancels queued work on logout',async t=>{
  const {database,device,state,storage}=fixture();
  globalThis.window=new EventTarget();
  window.CustomEvent=CustomEvent;
  globalThis.document=new EventTarget();
  globalThis.localStorage=storage;
  t.after(()=>{delete globalThis.window;delete globalThis.document;delete globalThis.localStorage;});
  let auth,finished;
  const client={auth:{onAuthStateChange(fn){auth=fn;}}};
  const wait=()=>new Promise(resolve=>{finished=resolve;});
  startUploads({database,device,client,delay:15,onSettled:()=>finished()});
  const first=wait();auth('INITIAL_SESSION',{user:{id:'a'}});await first;
  assert.equal(state.writes,1);
  const edit=()=>committed(accountSaveTypes.find(t=>t.id==='collection').key);
  const second=wait();state.local={id:2};edit();state.local={id:3};edit();await second;
  assert.equal(state.remote.copy.id,3);assert.equal(state.writes,2);
  state.local={id:4};edit();auth('SIGNED_OUT',null);
  await new Promise(resolve=>setTimeout(resolve,35));
  assert.equal(state.writes,2);
});

test('A real catalogue compresses losslessly including question order and old plain JSON stays readable',async()=>{
  const snapshot={format:ACCOUNT_SAVE_FORMAT,kind:'study',value:prepareJourneySession(null,catalogue,123)};
  const compressed=await pack(snapshot);
  assert.ok(JSON.stringify(compressed).length<JSON.stringify(snapshot).length/2);
  assert.equal(JSON.stringify(await unpack(compressed)),JSON.stringify(snapshot));
  assert.equal(await unpack(snapshot),snapshot);
});

test('Supabase SDK sends owner, revision and timestamp filters and treats a zero-row update as a conflict',async()=>{
  const queries=[];
  const client=createClient('https://local.invalid','synthetic',{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:async(url,options)=>{
    queries.push({url:new URL(url),method:options.method});
    return new Response('[]',{status:200,headers:{'Content-Type':'application/json'}});
  }}});
  const database=createAccountDatabase(client);
  const snapshot={format:ACCOUNT_SAVE_FORMAT,kind:'collection',value:{version:1,saved:{w:{look:true}},sessions:[]}};
  await assert.rejects(database.save('tester','collection',snapshot,3,'stamp'),{conflict:true});
  const {url,method}=queries[0];
  assert.equal(method,'PATCH');
  for(const [k,v] of Object.entries({owner_id:'tester',kind:'collection',revision:3,updated_at:'stamp'}))assert.equal(url.searchParams.get(k),'eq.'+v);
});
