import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSample,compareSamples,sampleInputs} from '../../tools/art-atlas-preview/sample-profile.mjs';
import {buildTastePortrait} from '../../public/art-atlas/taste-portrait.mjs';
import {personalReading,reassignmentRate} from '../../public/art-atlas/personal-reading.mjs';
import {buildProfileShareAspects,renderProfileShareCanvas} from '../../public/art-atlas/profile-share.mjs';

test('the admiration experiment preserves favourites, appeal, records and all other measures',()=>{
  const original=sampleInputs();
  for(const mode of ['reverse','level']){
    const {answers}=sampleInputs(mode);
    for(const r of original.rounds){
      if(r.axis==='achievement'){
        for(const [id,point] of Object.entries(answers[r.id].points)){
          const [x,y]=original.answers[r.id].points[id];
          assert.deepEqual(point,[x,mode==='reverse'?100-y:50]);
          point[1]=y;
        }
      }
      assert.deepEqual(answers[r.id],original.answers[r.id]);
    }
  }
});

test('six comparison excerpts agree with the full reading, its evidence and share text',()=>{
  const results=compareSamples();
  assert.deepEqual(results.map(r=>r.reading.kind),['split','together','across','across','across','across']);
  assert.deepEqual(results.slice(2).map(r=>r.reading.key),['visible-paint-marks','layered-space','intimate-figures','expressive-distortion']);
  assert.equal(new Set(results.map(r=>r.reading.text)).size,6);
  assert.match(results[1].reading.text,/landscapes.*higher marks for technique.*brushstrokes/);
  assert.match(results[0].reading.text,/landscapes.*smoother painting higher marks/);
  for(const {reading} of results.slice(0,2)){
    const seen=new Set([...reading.support,...reading.counter].flatMap(g=>g.workIds));
    const check=reading.subjectCheck;
    assert.ok(check.support.length>=8);
    assert.ok([...check.support,...check.counter].every(row=>row.workIds.every(id=>!seen.has(id))));
  }
  assert.match(results[1].reading.plainText,/higher marks for technique/);
  assert.deepEqual(results[0].reading.scores,[[89,38],[36,87]]);
  assert.deepEqual(results[1].reading.scores,[[89,62],[36,13]]);
  for(const {mode,reading,count} of results){
    const {portrait,works}=buildSample(mode);
    assert.equal(portrait.coverage.validRounds,count);
    assert.equal(portrait.profileSummary.title,reading.title);
    assert.ok(portrait.summaryBeforeReading);
    assert.deepEqual(portrait.reading,reading);
    const evidence=[...reading.support,...reading.counter];
    assert.equal(new Set(evidence.map(g=>g.roundId)).size,evidence.length);
    for(const id of reading.workIds)assert.ok(reading.support.some(g=>g.workIds.includes(id)));
    const share=buildProfileShareAspects({portrait,works}).find(a=>a.id==='profile');
    assert.equal(share.lede,reading.text);
    assert.equal(share.nextQuestion,reading.question);
  }
});

test('exact two-sided reassignment counts tied assignments and weights panels equally',()=>{
  const one={withFeature:[{y:90}],without:[{y:10}]};
  assert.equal(reassignmentRate(Array(4).fill(one)),2/16);
  assert.equal(reassignmentRate(Array(7).fill(one)),2/128);
  assert.equal(reassignmentRate([{withFeature:[{y:50}],without:[{y:50},{y:50}]}]),1);
  assert.equal(reassignmentRate([one,{withFeature:one.without,without:one.withFeature}]),1);
});

test('weak, reversed or previously challenged preferences cannot seed a story',()=>{
  const driver='visible-paint-marks';
  const lead={driver,direction:1,recurring:true,supportingSets:8,independentSets:9,artistCount:5};
  for(const override of [{direction:-1},{artistCount:2},{supportingSets:5},{independentSets:13},{recurring:false},{}]){
    assert.equal(personalReading({candidates:[{...lead,...override}],challenged:new Set(Object.keys(override).length?[]:[driver])}),null);
  }
});

test('favourites can be removed without erasing the quiz reading and attention changes independently',()=>{
  const data=sampleInputs('reverse'),base=buildTastePortrait(data);
  const withoutSelections={...data,rounds:data.rounds.filter(r=>!base.preferenceEvidence.favouriteRoundIds.includes(r.id))};
  const noFavourites=buildTastePortrait(withoutSelections);
  assert.equal(noFavourites.preferenceEvidence.explicitFavourites.length,0);
  assert.equal(noFavourites.profileSummary.title,base.profileSummary.title);
  assert.equal(noFavourites.profileSummary.text,base.profileSummary.text);
  assert.deepEqual(noFavourites.quizReading,base.quizReading);
  assert.ok(base.quizReading.find(l=>l.id==='attention'));
  for(const round of data.rounds.filter(r=>r.axis==='attention')){
    for(const point of Object.values(data.answers[round.id].points))point[1]=50;
  }
  const edited=buildTastePortrait(data);
  assert.deepEqual(edited.preferenceEvidence.explicitFavourites,base.preferenceEvidence.explicitFavourites);
  assert.deepEqual(edited.quizReading,base.quizReading.filter(l=>l.id!=='attention'));
});

test('the chosen insight and its actual paintings reach the exported canvas',async()=>{
  const data=buildSample('reverse');
  const [main]=buildProfileShareAspects(data);
  assert.equal(main.headline,'Visible brushwork & Layers of space');
  assert.deepEqual(main.insights.map(i=>i.id),['attention','connection','return','meaning','context','recognition']);
  for(const line of main.insights){
    const labels=[],draws=[];
    const ctx={measureText:t=>({width:t.length*12}),fillRect(){},fillText:t=>labels.push(t),drawImage:img=>draws.push(img.url)};
    const baseURI='https://example.org/art-atlas/';
    await renderProfileShareCanvas({aspect:main,insightId:line.id,document:{baseURI,createElement:()=>({getContext:()=>ctx})},loadImage:async url=>({url,width:450,height:300})});
    assert.ok(labels.join(' ').includes(line.text));
    assert.deepEqual(draws.slice(1),line.images.map(w=>new URL(w.image,baseURI).href));
  }
});
