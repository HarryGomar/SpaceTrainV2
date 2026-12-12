import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {buildSignature} from '../../public/art-atlas/taste-signature.mjs';
import {renderTastePortrait} from '../../public/art-atlas/taste-portrait-view.mjs';
import {buildProfileShareAspects} from '../../public/art-atlas/profile-share.mjs';
import {plates} from '../../public/art-atlas/type-gallery.mjs';
import works from '../../public/art-atlas/artworks.json' with {type:'json'};
import annotationReviews from '../../public/art-atlas/artwork-attribute-reviews.json' with {type:'json'};
import {prepareJourneySession,restoreStudyRound} from '../../public/art-atlas/deep-study.mjs';
import {isContinuousPreferenceRound} from '../../public/art-atlas/continuous-preference.mjs';
import {coordinates,typeAxes,tasteTypes} from '../../public/art-atlas/taste-types.mjs';
import {resolveArtworkAttributes} from '../../public/art-atlas/artwork-quality-review.mjs';
import {reproductionMeasures} from '../../public/art-atlas/reproduction-measures.mjs';
import {buildTasteInquiry} from '../../public/art-atlas/taste-inquiry.mjs';
import {buildTastePortrait} from '../../public/art-atlas/taste-portrait.mjs';
const s=prepareJourneySession(null,works,1000);
const rounds=s.plan.map(raw=>restoreStudyRound(raw,s.manifest.catalogue)).filter(r=>isContinuousPreferenceRound(r)&&r.evidence.role==='discovery'&&r.evidence.panelNumber);
const coords=new Map(works.map(w=>{
  const review=resolveArtworkAttributes(w,{currentWorks:works,annotationReviews});
  const values=Object.fromEntries(Object.entries(review?.attributes||{}).map(([k,v])=>[k,({present:1,absent:0})[v.status]]));
  return [w.id,coordinates(values,reproductionMeasures(w))];
}));
function plant(code,amount=17){
  const rate=w=>Math.max(0,Math.min(100,Math.round(coords.get(w.id).reduce((n,v,i)=>n+amount*v*(code[i]===typeAxes[i].poles[0]?1:-1),50))));
  const answers=Object.fromEntries(rounds.map(r=>[r.id,{workIds:r.works.map(w=>w.id),criterion:'preference',positions:Object.fromEntries(r.works.map(w=>[w.id,rate(w)])),confirmed:true}]));
  return {works,rounds,answers,includeSignature:true};
}

test('All sixteen directions recover on strong planted personal appeal in the opening panels',()=>{
  assert.equal(new Set(tasteTypes.map(t=>t.title)).size,16);
  for(const {code,title} of tasteTypes){
    const {signature:s}=buildTasteInquiry(plant(code));
    assert.equal(s.code,code);
    assert.equal(s.title,title);
    assert.equal(s.sets,18);
    for(const axis of s.axes){
      assert.ok(axis.artists>=3);
      assert.ok(axis.support.every(p=>p.gap>=10));
      assert.equal(axis.support.length+axis.counter.length,axis.sets);
      assert.ok(axis.support.every(p=>rounds.find(r=>r.id===p.roundId).works.filter(w=>p.workIds.includes(w.id)).length===2));
    }
    for(const id of [plates[code][0],plates[code][2]].filter(Boolean))assert.ok(works.find(w=>w.id===id));
  }
});

test('Blank, tied, near-tied and isolated responses never yield a type',()=>{
  assert.equal(buildTasteInquiry({...plant('IDPV'),rounds:rounds.slice(0,4)}).signature,null);
  for(const amount of [0,1]){
    const data=plant('IDPV',amount);
    assert.equal(buildTasteInquiry(data).signature.resolved,0);
    data.answers[rounds[0].id].positions[rounds[0].works[0].id]=100;
    assert.equal(buildTasteInquiry(data).signature.resolved,0);
  }
});

test('Avoiding one pole does not imply preferring the other, and contradictory evidence reopens letters',()=>{
  const rows=new Map();
  const sets=Array.from({length:9},(_,i)=>({entry:{round:{id:'round'+i}},items:[0,1].map(j=>{
    const work={id:'item'+i+'-'+j,title:'Work'};
    rows.set(work.id,{review:true,artist:'artist'+i,work,values:{'intimate-figures':0,landscape:j}});
    return {work,value:j?20:80};
  })}));
  assert.equal(buildSignature({sets,rows}).resolved,0);
  for(const row of rows.values())row.values['intimate-figures']=1-row.values.landscape;
  const partial=buildSignature({sets,rows});
  assert.equal(partial.code,'I···');
  assert.match(partial.summary,/60 points/);
  assert.equal(buildSignature({sets,rows,candidates:[{driver:'landscape',contextContrast:true}]}).axes[0].status,'varies');
});

test('Full result flows through the portrait, evidence and share card',()=>{
  const data=plant('NDBV'),portrait=buildTastePortrait(data);
  const html=renderTastePortrait({...data,portrait,image:()=>'<img>',esc:String});
  const {window}=new JSDOM(html,{url:'https://example.org/art-atlas/'});
  assert.equal(window.document.querySelectorAll('#question-title').length,1);
  assert.equal(window.document.querySelector('#question-title').textContent,portrait.profileSummary.title);
  assert.equal(window.document.querySelector('#profile-signature').tagName,'SECTION');
  assert.equal(window.document.querySelector('#signature-title').textContent,'The Wayfarer NDBV');
  assert.match(window.document.querySelector('.tp-hero-threads a[href="#profile-signature"]').textContent,/Taste profiles/);
  assert.equal(window.document.querySelector('#signature-title a').hash,'#NDBV');
  assert.ok(window.document.querySelector('.tp-signature > header a[href="./profiles.html?types"]'));
  const controls=window.document.querySelectorAll('.tp-signature-axes input');
  assert.equal(controls.length,4);
  for(const control of controls){
    control.click();
    assert.ok(control.checked);
    const article=window.document.getElementById(control.getAttribute('aria-controls'));
    assert.ok(article.querySelector('.tp-evidence'));
    assert.equal(article.querySelectorAll('.tp-type-pair figure').length,2);
  }
  assert.equal(new Set([...controls].map(c=>c.parentElement.style.getPropertyValue('--axis-colour'))).size,4);
  assert.equal(window.document.querySelectorAll('.tp-signature-axes .is-chosen').length,4);
  assert.match(window.document.querySelector('#profile-signature footer>a').href,/#NDBV$/);
  const card=buildProfileShareAspects({portrait,works}).find(c=>c.id==='signature');
  assert.equal(card.headline,'The Wayfarer');
  assert.ok(card.artworks.every(w=>portrait.signature.examples.includes(w.id)));
  window.close();
});

for(const route of ['?types','?examples'])test('Profile explorer '+(route||'gallery')+' changes readings without saving a study',async()=>{
  const {window}=new JSDOM('<main id="profile-explorer"></main>',{url:'https://example.org/art-atlas/profiles.html'+route});
  window.scrollTo=()=>{};
  const root=window.document.querySelector('main');
  const globals={window,document:window.document,history:window.history,location:window.location,fetch:async()=>({ok:true,json:async()=>works})};
  const prior=new Map(Object.keys(globals).map(k=>[k,globalThis[k]]));
  try{
    Object.assign(globalThis,globals);
    await import('../../public/art-atlas/profile-explorer.mjs?testGallery'+route);
    if(route==='?types'){
      assert.equal(root.querySelectorAll('[data-code]').length,16);
      assert.equal(new Set(tasteTypes.map(t=>t.colour)).size,16);
      for(const {code,title,colour} of tasteTypes){
        root.querySelector('[data-code='+code+']').click();
        assert.equal(root.querySelector('#type-title').firstChild.textContent.trim(),title);
        assert.equal(root.querySelector('.profile-stage').style.getPropertyValue('--lens-colour'),colour);
        assert.equal(window.location.hash,'#'+code);
      }
      root.querySelector('[data-pole=I]').click();
      assert.equal(window.location.hash,'#IOBM');
    }else{
      assert.equal(root.querySelectorAll('[data-case]').length,5);
      const reading=()=>root.querySelector('.sample-reading').textContent;
      const edit=(input,n)=>{input.value=n;input.dispatchEvent(new window.Event('input',{bubbles:true}));};
      const inputs=root.querySelectorAll('input');
      assert.match(reading(),/Milkmaid appeals more/);
      [25,95,90,15].forEach((n,i)=>edit(inputs[i],n));
      assert.match(reading(),/Delights appeals more/);
      for(const btn of root.querySelectorAll('[data-case]')){
        btn.click();
        const before=reading();
        root.querySelector('[data-tie]').click();
        assert.notEqual(reading(),before);
        root.querySelector('[data-reset]').click();
        assert.equal(reading(),before);
      }
    }
    assert.equal(window.localStorage.length,0);
  }finally{
    for(const [k,v] of prior)if(v===undefined)delete globalThis[k];else globalThis[k]=v;
    window.close();
  }
});

test('A visual label links to a searchable property with the same source identity',async()=>{
  const {qualityMarkup,paintingQualities}=await import('../../public/art-atlas/painting-qualities.mjs');
  const {paintingSearchText}=await import('../../public/art-atlas/painting-gallery-data.mjs');
  const work=works.find(w=>w.id==='study-vermeer-milkmaid');
  assert.match(qualityMarkup(work,String),/Tactile%20material%20detail#qualities/);
  assert.match(paintingSearchText(work),/tactile material detail/);
  assert.doesNotMatch(paintingSearchText(work,{includeCurrentContext:false}),/tactile material detail/);
  const changed={...work,image:'different.jpg'};
  assert.equal(qualityMarkup(changed,String),'');
  const gallery=works.map(paintingQualities).filter(Boolean);
  assert.equal(gallery.length,503);
  assert.equal(gallery.filter(w=>w.terms.includes('Vivid colour')).length,126);
  assert.equal(gallery.filter(w=>w.terms.includes('Muted colour')).length,126);
  assert.ok(gallery.every(w=>!(w.terms.includes('Muted colour')&&w.terms.includes('Vivid colour'))));
});

test('Leaving out any single opening panel preserves all sixteen strong planted profiles',()=>{
  const rows=new Map(works.map(work=>{
    const review=resolveArtworkAttributes(work,{currentWorks:works,annotationReviews});
    const values=Object.fromEntries(Object.entries(review?.attributes||{}).map(([k,v])=>[k,({present:1,absent:0})[v.status]]));
    return [work.id,{review,work,values,artist:work.artist}];
  }));
  function toSets({rounds,answers}){
    return rounds.map(round=>({entry:{round},items:round.works.map(work=>({work,value:answers[round.id].positions[work.id]}))}));
  }
  let correct=0,missing=0,opposite=0,total=0;
  for(const {code} of tasteTypes){
    const sets=toSets(plant(code));
    for(const omitted of sets){
      const s=buildSignature({sets:sets.filter(set=>set!==omitted),rows});
      total++;
      if(s.code===code)correct++;
      else if([...s.code].some((l,i)=>l!=='·'&&l!==code[i]))opposite++;
      else missing++;
    }
  }
  assert.deepEqual({correct,missing,opposite,total},{correct:288,missing:0,opposite:0,total:288});
  const sets=toSets(plant('NDBV'));
  const colour=buildSignature({sets,rows}).axes[3];
  const pair=colour.support[0];
  const checks=[{entry:{round:{evidence:{repeatOf:pair.roundId}}},items:pair.workIds.map((id,i)=>({work:rows.get(id).work,value:i?90:10}))}];
  assert.equal(buildSignature({sets,rows,checks}).axes[3].status,'varies');
});

test('Lightness, detail, orientation and hue breadth alone cannot stand in for a profile letter',()=>{
  const data=plant('NDBV');
  for(const key of ['lightness','chroma','hueDiversity','edgeFocus','tonalSpread','horizontal','diagonals','edgeDensity']){
    for(const r of rounds)for(const w of r.works){
      data.answers[r.id].positions[w.id]=Math.round(100*(reproductionMeasures(w)[key]??.5));
    }
    const {signature}=buildTasteInquiry(data);
    assert.equal(signature.code,key==='chroma'?'···V':'····',key);
    if(key!=='chroma')assert.equal(signature.footnote?.key,key);
    if(key==='lightness')assert.equal(signature.axes[3].status,'overlap');
  }
});

test('Three letters show both possible profiles without assigning the fourth or displacing the original headline',()=>{
  const data=plant('NDBV');
  for(const r of rounds)for(const w of r.works){
    const [subject,space,surface]=coords.get(w.id);
    data.answers[r.id].positions[w.id]=Math.round(50-17*subject+16*space-14*surface);
  }
  const portrait=buildTastePortrait(data);
  assert.equal(portrait.signature.code,'NDB·');
  const {window}=new JSDOM(renderTastePortrait({...data,portrait,image:()=>'<img>',esc:String}),{url:'https://example.org/art-atlas/'});
  const doc=window.document;
  assert.equal(doc.querySelector('#question-title').textContent,portrait.profileSummary.title);
  assert.deepEqual([...doc.querySelectorAll('.tp-profile-links > .tp-type-next a')].map(a=>a.hash).sort(),['#NDBM','#NDBV']);
  assert.ok(doc.querySelector('nav a[href="#profile-signature"]'));
  assert.match(doc.querySelector('.tp-profile-gallery').textContent,/All 16 profiles/);
  assert.equal(doc.querySelector('.tp-type-next').closest('details'),null);
  assert.equal(doc.querySelectorAll('.tp-signature-axes .is-chosen').length,3);
  assert.equal(doc.querySelectorAll('.tp-type-readings article').length,4);
  assert.ok(doc.querySelector('.tp-hero-gallery'));
  assert.ok(!buildProfileShareAspects({portrait,works}).some(a=>a.id==='signature'));
  window.close();
});
