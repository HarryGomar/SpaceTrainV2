import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {mountSample} from '../../tools/art-atlas-preview/sample-profile.mjs';
import {matchedComparisons} from '../../public/art-atlas/taste-inquiry.mjs';
import {buildProfileShareAspects,renderProfileShareCanvas} from '../../public/art-atlas/profile-share.mjs';

test('sample replays real rounds, keeps the original reading and never pulls in account storage',async()=>{
  const html=readFileSync(new URL('../../tools/art-atlas-preview/sample.html',import.meta.url),'utf8');
  assert.doesNotMatch(html,/auto-upload|app\.js/);
  const {window}=new JSDOM(html,{url:'https://example.org/art-atlas/sample.html'});
  const {document,location}=window;
  const original=new Map(['document','window','location'].map(k=>[k,globalThis[k]]));
  try{
    Object.assign(globalThis,{window,document,location});
    window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
    window.localStorage.setItem('study','untouched');
    const {portrait,works,rounds,answers}=mountSample();
    const query=s=>document.querySelector(s);
    assert.equal(rounds.length,100);
    assert.equal(query('#question-title').textContent,'Visible brushwork & Layers of space');
    assert.equal(query('.tp-hero-heading .profile-summary').textContent,portrait.reading.text);
    assert.equal(query('.tp-index-item[open]').id,'profile-category-context');
    assert.equal(query('.tp-close-meter'),null);
    for(const item of document.querySelectorAll('.tp-index-item')){
      assert.equal(item.querySelector(':scope > summary').childElementCount,0,'Topic selector only shows its label');
      assert.ok(item.querySelector('.tp-index-body > .tp-reading-conclusion'));
      assert.ok(item.querySelector('.tp-index-body > .tp-evidence .tp-topic-proof .tp-evidence-row'));
      assert.equal(item.querySelector('.tp-index-pictures small'),null);
    }
    assert.equal(query('#profile-category-admiration > summary').textContent,'Admiration');
    assert.doesNotMatch(query('#profile-category-appeal .tp-reading-conclusion').textContent,/points|sets/);
    assert.equal(query('#profile-favourites details').open,false);
    assert.match(query('#profile-favourites').textContent,/Dramatic lighting/);
    const swatches=[...document.querySelectorAll('.tp-signature-axes label img')];
    assert.equal(swatches.length,4);
    assert.ok(swatches.every(img=>img.width>0&&img.width<100&&img.height>0&&img.height<100));
    assert.ok(query('link[href*="taste-profile.css?v="]'));
    const favourite=query('#profile-favourites .tp-evidence');
    favourite.querySelector('summary').click();
    assert.equal(favourite.open,false);
    assert.equal(query('dialog[open] #profile-details-title').textContent,'Layers of space');
    assert.equal(document.querySelectorAll('dialog[open] .tp-story-pair figure').length,2);
    query('#axis-human-presence summary').click();
    assert.equal(query('dialog[open] #profile-details-title').textContent,'Human presence');
    assert.match(query('dialog[open] .tp-axis-counts').textContent,/less focus on people/);
    assert.equal(query('#profile-axes .tp-axis-entry > .taste-axis-balance'),null);
    const responses=query('#profile-response-maps').closest('.tp-chapter');
    assert.equal(responses.open,false);
    query('a[href="#profile-response-maps"]').click();
    assert.equal(responses.open,true);
    assert.equal(portrait.coverage.validRounds,100);
    assert.doesNotMatch(document.body.textContent,/Simulated answers|Sample profile/i);
    assert.equal(document.querySelectorAll('.tp-hero-work').length,5);
    assert.equal(document.querySelectorAll('#profile-favourites .tp-work-name').length,6);
    for(const selector of ['#profile-favourites','#profile-refine .tp-index-item','#profile-axes','.tp-comparisons','#profile-response-maps','.tp-repeat','.tp-palette','#profile-explore','#profile-museums']){
      assert.ok(query(selector),selector);
    }
    assert.ok(query('#profile-refine').compareDocumentPosition(query('#profile-signature'))&window.Node.DOCUMENT_POSITION_FOLLOWING);
    for(const link of document.querySelectorAll('a[href^="#"]'))assert.ok(document.getElementById(link.hash.slice(1)),link.hash);
    const tabs=document.querySelectorAll('[data-response-index]');
    assert.equal(tabs.length,portrait.connections.reportedGridMaps.length);
    assert.equal(tabs.length,19);
    assert.match(tabs[1].textContent,/Appeal & attention/);
    assert.match(tabs[4].textContent,/Understanding & connection/);
    tabs[1].click();
    assert.equal(tabs[1].getAttribute('aria-selected'),'true');
    const {signature}=portrait;
    assert.equal(signature.resolved,3);
    assert.equal(query('#signature-title .tp-letters'),null);
    assert.equal(document.querySelectorAll('.tp-type-next a').length,2);
    const space=signature.axes[1];
    assert.equal(space.letter,null);
    const {roundId,workIds,values}=space.challenge;
    assert.deepEqual(workIds.map(id=>answers[roundId].positions[id]),values);
    assert.deepEqual([...document.querySelectorAll('#profile-dimension-1 .tp-type-pair button')].map(b=>b.dataset.work),workIds);
    assert.equal(space.support.length+space.counter.length,space.sets);
    assert.equal(query('#profile-refine .tp-matched').textContent.includes('all 3 pairs'),true);
    assert.ok(query('#profile-refine .tp-matched-note'));
    assert.doesNotMatch(query('#profile-refine').textContent,/Another possibility|direction recurred/i);
    const shares=buildProfileShareAspects({portrait,works});
    const palette=shares.find(a=>a.id==='palette');
    assert.ok(palette.artworks.every(w=>w.colours.every(colour=>works.find(x=>x.id===w.id).analysis.palette.swatches.includes(colour))));
    assert.equal(shares.find(a=>a.id==='preferences').qualities.length,3);
    const poster=shares.find(a=>a.id==='profile');
    const matches=shares.find(a=>a.id==='matches');
    assert.deepEqual(matches.profiles.map(t=>t.title),['The Wayfarer','The Colourist']);
    assert.equal(new Set(matches.profiles.map(t=>t.colour)).size,2);
    assert.deepEqual(poster.gallery.map(a=>a.id),portrait.preferenceEvidence.explicitFavourites.map(a=>a.workId));
    assert.deepEqual(poster.readings.map(l=>l.id).sort(),[...new Set([...portrait.quizReading,...portrait.answerConnections].map(l=>l.id))].sort());
    const draws=[],labels=[],fills=[];
    const ctx={measureText:s=>({width:s.length*15}),fillRect(...args){fills.push(args);},fillText(text){labels.push(text);},drawImage(img){draws.push(img.url);}};
    const settings={document:{baseURI:document.baseURI,createElement:()=>({getContext:()=>ctx})},loadImage:async url=>({url,width:450,height:300})};
    for(const aspect of [poster,matches]){
      const canvas=await renderProfileShareCanvas({...settings,aspect});
      assert.deepEqual(fills,[[0,0,canvas.width,canvas.height]]);
      assert.ok(canvas.width>canvas.height);
      assert.deepEqual(draws,poster.gallery.map(w=>new URL(w.image,document.baseURI).href));
      assert.ok(labels.join('').includes(aspect.headline));
      draws.length=labels.length=fills.length=0;
    }
    const vertical=await renderProfileShareCanvas({...settings,aspect:poster,portraitFormat:true});
    assert.ok(vertical.width<vertical.height);
    assert.equal(draws.length,5);
    draws.length=0;
    const painting=shares.find(a=>a.id==='paintings');
    const featured=painting.gallery.at(-1);
    await renderProfileShareCanvas({...settings,aspect:painting,featuredId:featured.id});
    assert.equal(draws[0],new URL(featured.image,document.baseURI).href);
    assert.equal(draws.length,painting.gallery.length);
    assert.ok(!labels.some(l=>/simulated answers/i.test(l)));
    const contrast=shares.find(a=>a.id==='contrast');
    for(const showScores of [true,false]){
      labels.length=0;
      await renderProfileShareCanvas({...settings,aspect:contrast,showScores});
      assert.equal(labels.includes(String(contrast.artworks[0].measures[0].value)),showScores);
    }
    const aspects=buildProfileShareAspects({portrait,works,simulation:true});
    assert.ok(aspects.length&&aspects.every(a=>a.simulation));
    query('.tp-reading-actions .tp-evidence > summary').click();
    const modal=query('dialog[open] .profile-details-content');
    assert.deepEqual([...modal.querySelectorAll('.tp-story-pair button')].map(b=>b.dataset.work),portrait.reading.workIds);
    assert.equal(modal.querySelectorAll('.tp-story-sets .tp-evidence-row').length,5);
    assert.equal(modal.querySelector('.tp-story-sets').open,false);
    assert.equal(modal.querySelector('.tp-story-opening p').textContent,portrait.reading.detail);
    assert.deepEqual([...modal.querySelectorAll('.tp-story-sets table tbody tr')].map(tr=>[...tr.querySelectorAll('td')].map(cell=>Number(cell.textContent))),portrait.reading.scores);
    modal.querySelector('.tp-story-sets summary').click();
    assert.equal(modal.querySelector('.tp-story-sets').open,true);
    query('.tp-stats-open').click();
    assert.equal(query('dialog[open] .tp-statistics dd').textContent,'100');
    assert.equal(window.localStorage.length,1);
    assert.equal(window.localStorage.getItem('study'),'untouched');
  }finally{
    for(const [k,v] of original)if(v===undefined)delete globalThis[k];else globalThis[k]=v;
    window.close();
  }
});

test('the development fixture has no public entry point or links',()=>{
  const root=new URL('../../public/art-atlas/',import.meta.url);
  for(const file of ['sample.html','sample-study.json','sample-profile.mjs'])assert.equal(existsSync(new URL(file,root)),false);
  for(const file of ['index.html','type-gallery.mjs','profile-explorer.mjs','taste-portrait-view.mjs']){
    assert.doesNotMatch(readFileSync(new URL(file,root),'utf8'),/sample\.html|sample-study\.json|sample-profile\.mjs/);
  }
});

test('matched comparisons require a known common rival and select pairs independently of scores',()=>{
  const keys=['landscape','layered-space','narrative-detail','imagined-world','dramatic-light','material-detail'];
  const rows=new Map();
  const sets=Array.from({length:3},(_,n)=>({
    entry:{round:{id:'q'+n}},
    items:[0,1,2].map(j=>{
      const id=n+'-'+j;
      const values=Object.fromEntries(keys.map(k=>[k,j===2?1:0]));
      rows.set(id,{artist:'artist'+n,values:{...values,'precise-rendering':0,'visible-paint-marks':j===0?1:0}});
      return {work:{id,title:id},value:[75,50,5][j]};
    })
  }));
  const read=()=>matchedComparisons('visible-paint-marks',sets,rows);
  const before=read().pairs.map(p=>p.workIds);
  assert.deepEqual(before,[['0-0','0-1'],['1-0','1-1'],['2-0','2-1']]);
  for(const set of sets)for(const item of set.items)item.value=100-item.value;
  assert.deepEqual(read().pairs.map(p=>p.workIds),before);
  rows.get('0-0').values['precise-rendering']=null;
  assert.equal(read(),null);
  rows.get('0-0').values['precise-rendering']=1;
  assert.equal(read(),null);
});
