import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import works from '../../public/art-atlas/artworks.json' with {type:'json'};
import data from '../../public/art-atlas/reproduction-measures.json' with {type:'json'};
import {isStudyEligibleArtwork} from '../../public/art-atlas/study-eligibility.mjs';
import {reproductionMeasures,REPRODUCTION_FIELDS} from '../../public/art-atlas/reproduction-measures.mjs';

const workById = id => works.find(work => work.id === id);
const read = id => reproductionMeasures(workById(id));

test('Every measured reproduction matches local bytes and the eligible subset supplies the rank distribution',()=>{
  assert.equal(works.length,Object.keys(data.works).length);
  const scores=[];
  for(const work of works) {
    const [image,source,digest]=data.works[work.id];
    assert.equal(image,work.image);
    assert.equal(source,work.sourceUrl);
    const file=new URL('../../public/art-atlas/'+image,import.meta.url);
    assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),digest,work.id);
    const score=reproductionMeasures(work);
    if(!isStudyEligibleArtwork(work)) {
      assert.equal(score,null);
      continue;
    }
    assert.ok(score,work.id);
    assert.deepEqual(Object.keys(score),REPRODUCTION_FIELDS);
    scores.push(score);
  }
  for(const field of REPRODUCTION_FIELDS) {
    const values=scores.map(score=>score[field]).filter(v=>v!==null);
    assert.ok(values.length>=.9*scores.length,field);
    assert.ok(values.every(v=>Number.isFinite(v)&&v>=0&&v<=1),field);
    // Equal midranks have a mean of .5 even where raw values tie.
    assert.ok(Math.abs(values.reduce((a,b)=>a+b,0)/values.length-.5)<.0001,field);
  }
});

test('Unverified or conflicting previews cannot inherit measurements by ID',()=>{
  const work=workById('monet-water-lilies');
  assert.ok(reproductionMeasures(work));
  assert.equal(reproductionMeasures({id:work.id,image:work.image,sourceUrl:work.sourceUrl}),null);
  for(const change of [{sha256:'a'.repeat(64)},{image:'other.jpg'},{sourceUrl:'https://example.invalid'},{id:'__proto__'},{studyEligible:false}])
    assert.equal(reproductionMeasures({...work,...change}),null);
});

test('Colour strength, hue variety, edge concentration and direction answer distinct questions',()=>{
  const rothko=read('add-rothko-orange-yellow'), klee=read('add-klee-flowering-tree');
  assert.ok(rothko.chroma>klee.chroma);
  assert.ok(klee.hueDiversity>rothko.hueDiversity);
  const pollock=read('add-pollock-convergence'), warhol=read('add-warhol-gold-marilyn');
  assert.ok(pollock.edgeDensity>warhol.edgeDensity);
  assert.ok(warhol.edgeFocus>pollock.edgeFocus);
  assert.ok(read('add-kandinsky-rowing').diagonals>read('mondrian-composition').diagonals);
  assert.equal(read('add-albers-light-grey-wall').hueDiversity,null);
  assert.equal(read('add-newman-prometheus-bound').horizontal,null);
});
