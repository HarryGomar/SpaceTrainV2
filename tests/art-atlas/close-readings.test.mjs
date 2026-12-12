import test from 'node:test';
import assert from 'node:assert/strict';
import catalogue from '../../public/art-atlas/artworks.json' with {type:'json'};
import {exampleReadings} from '../../public/art-atlas/profile-examples.mjs';
import {compareQualities,compareJudgments} from '../../public/art-atlas/close-readings.mjs';
import {buildProfileIntelligence} from '../../public/art-atlas/profile-intelligence.mjs';
import {composeFavouriteSummary} from '../../public/art-atlas/profile-summary.mjs';
import {AXES} from '../../public/art-atlas/engine.mjs';

test('Real reproductions generate five distinct example readings and withdraw each after the example tie',()=>{
  const cases=exampleReadings(catalogue);
  assert.equal(cases.length,5);
  assert.deepEqual(cases[0].reading.within.workIds,['study-monet-japanese-footbridge','monet-water-lilies']);
  assert.match(cases[0].reading.within.text,/separate groups/);
  assert.deepEqual(cases.map(c=>c.reading?.id),['contrast-layered-space-open-expanse','both-open-expanse-narrative-detail','split-achievement','split-connection','split-attention']);
  for(const c of cases)assert.equal(c.tied,undefined);
});

function data(gaps) {
  const rows=new Map();
  const sets=gaps.map((gap,i)=>({entry:{round:{id:'set'+i}},items:[0,1].map(n=>{
    const work={id:'w'+i+n,title:'Work '+i+n};
    const values={'layered-space':1-n,'open-expanse':n,...Object.fromEntries(Array.from({length:10},(_,k)=>['control'+k,0]))};
    rows.set(work.id,{artist:work.id,values});
    return {work,value:50+(n?-gap:gap)/2};
  })}));
  return {rows,sets,read:()=>compareQualities(sets,rows)[0]};
}

test('Head-to-head evidence retains opposing and close sets and respects artist and annotation coverage',()=>{
  const f=data([48,68,90,22,-44,6]);
  assert.equal(f.read().support.length,4);
  assert.equal(f.read().counter.length,2);
  assert.match(f.read().boundary,/Work 41/);
  assert.equal(data([52,41,-52,44,-44]).read(),undefined);
  assert.equal(data([2,0,8,1]).read(),undefined);
  f.rows.get('w00').values['layered-space']=null;
  assert.equal(f.read(),undefined);
  const same=data([80,84,72,56]);
  same.rows.forEach(row=>row.artist='same');
  assert.equal(same.read(),undefined);
  assert.equal(data([-45,-30,-62]).read().pictures[0].id,'w21');
});

test('Maps require the exact instrument and fresh works. Same ranks with different gaps change the reading',()=>{
  const works=catalogue.slice(0,3);
  const round={id:'a',works,kind:'grid',axis:'achievement',axisDefinition:AXES.achievement};
  const answer={workIds:works.map(w=>w.id),axis:'achievement',confirmed:true,points:Object.fromEntries(works.map((w,i)=>[w.id,[[90,32],[31,91],[56,55]][i]]))};
  const read=()=>buildProfileIntelligence({works,rounds:[round],answers:{a:answer}}).closeReadings;
  assert.equal(read()[0].id,'split-achievement');
  assert.equal(compareJudgments([{round,answer},{round:{...round,id:'b'},answer}])[0].support.length,1);
  round.axisDefinition={...AXES.achievement,yName:'Something else'};
  assert.equal(read().length,0);
  round.axisDefinition=AXES.achievement;
  works.forEach((w,i)=>answer.points[w.id]=[57-i,50+i]);
  assert.equal(read().length,0);
});

test('A ubiquitous quality cannot become the headline just by covering all favourites',()=>{
  const works=catalogue.slice(0,4),favourites=works.map(w=>({workId:w.id}));
  const pattern={title:'Detail',favouriteWorkIds:works.slice(0,3).map(w=>w.id),exposureBaseline:{selectedKnown:4,presentedPoolKnown:20,presentedPoolWithQuality:16}};
  const read=()=>composeFavouriteSummary({works,favourites,patterns:[pattern]});
  assert.deepEqual(read().threads,[]);
  pattern.exposureBaseline.presentedPoolWithQuality=5;
  assert.match(read().text,/5 of 20/);
});
