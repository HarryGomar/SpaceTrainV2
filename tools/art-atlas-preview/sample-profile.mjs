// A separate entry point so this demonstration never loads a session or syncs it.
import works from '../../public/art-atlas/artworks.json' with {type:'json'};
import sample from './sample-study.json' with {type:'json'};
import {restoreStudyRound,validStudyAnswer,analyzeStudy} from '../../public/art-atlas/deep-study.mjs';
import {analyzeScenarios} from '../../public/art-atlas/scenarios.mjs';
import {buildTasteConnections} from '../../public/art-atlas/taste-connections.mjs';
import {buildTastePortrait} from '../../public/art-atlas/taste-portrait.mjs';
import {renderTastePortrait} from '../../public/art-atlas/taste-portrait-view.mjs';
import {artworkImageAttributes} from '../../public/art-atlas/artwork-image.mjs';
import {createArtworkDialog} from '../../public/art-atlas/artwork-dialog.mjs';
import {renderArtworkContext} from '../../public/art-atlas/artwork-context.mjs';
import {createProfileDetails} from '../../public/art-atlas/profile-details.mjs';
import {createProfileReadingTabs} from '../../public/art-atlas/profile-intelligence-view.mjs';
import {createProfileResponseTabs} from '../../public/art-atlas/profile-response-view.mjs';
import {buildTasteInquiry} from '../../public/art-atlas/taste-inquiry.mjs';
import {reportedGridMaps} from '../../public/art-atlas/response-portrait.mjs';
import {collectTastePatternSources} from '../../public/art-atlas/taste-axes.mjs';
import {withContinuousPreference} from '../../public/art-atlas/continuous-preference.mjs';
import reviews from '../../public/art-atlas/artwork-attribute-reviews.json' with {type:'json'};
import {profileThreadColour} from '../../public/art-atlas/profile-summary-view.mjs';
import {openProfileShare} from '../../public/art-atlas/profile-share.mjs';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const image=(w,extra='',options={})=>`<img ${artworkImageAttributes(w,options)} data-artwork="${esc(w.id)}" alt="${esc(w.alt||w.title)}" ${extra}>`;

const experiments={
  original:'Original scores',reverse:'Admiration reversed',level:'Equal admiration (50 for every work)',
  distance:'layered-space',people:'intimate-figures',strange:'expressive-distortion'
};
export function sampleInputs(mode='original'){
  const answers=structuredClone(sample.answers);
  const feature=['distance','people','strange'].includes(mode)?experiments[mode]:null;
  const rounds=sample.rounds.map(snapshot=>{
    const round=restoreStudyRound(snapshot,works);
    if(!round)throw Error('Invalid sample round '+snapshot.id);
    if(round.axis==='achievement'&&['reverse','level'].includes(mode)){
      for(const point of Object.values(answers[round.id].points))point[1]=mode==='level'?50:100-point[1];
    }
    if(!validStudyAnswer(round,answers[round.id]))throw Error('Invalid sample answer '+round.id);
    return round;
  });
  if(feature){
    // Reuse only the fresh works. Rebuild neutral panels to avoid carrying
    // a prediction, a favourite or a follow-up from another answer history.
    const sets=collectTastePatternSources({works,rounds,answers}).preferenceScopes.find(s=>s.channel==='personal-appeal').sets;
    const panels=[],ratings={};
    for(const {items,entry} of sets){
      const r=withContinuousPreference({id:entry.round.id,kind:'spectrum',criterion:'preference',works:items.map(i=>i.work),
        evidence:{construct:'preference',family:'individual-choice',role:'discovery'}});
      const positions=Object.fromEntries(items.map(({work,value})=>{
        const status=reviews.reviews[work.id]?.attributes?.[feature]?.status;
        const score=({present:82,absent:18})[status]??50;
        return [work.id,Math.round(score*.68+value*.32)];
      }));
      ratings[r.id]={workIds:r.works.map(w=>w.id),criterion:'preference',confirmed:true,positions};
      if(!validStudyAnswer(r,ratings[r.id]))throw Error(r.id);
      panels.push(r);
    }
    return {works,rounds:panels,answers:ratings,records:[]};
  }
  const records=rounds.flatMap(r=>answers[r.id].record||[]);
  return {works,rounds,answers,records};
}
export function buildSample(mode='original'){
  const data=sampleInputs(mode),{rounds,answers,records}=data;
  const portrait=buildTastePortrait(data);
  portrait.connections=buildTasteConnections(data);
  const study=analyzeStudy(works,rounds,answers);
  const arrangements=analyzeScenarios(works,records);
  return {...data,portrait,study,arrangements};
}

export function compareSamples(){
  return Object.keys(experiments).map(mode=>{
    const data=sampleInputs(mode);
    const {reading}=buildTasteInquiry({...data,annotationReviews:reviews,includeSignature:true,responseMaps:reportedGridMaps(data)});
    return {mode,reading,count:data.rounds.length};
  });
}

function mountComparison(app){
  const results=compareSamples();
  const labels={distance:'Favouring depth',people:'Favouring close figures',strange:'Favouring altered shapes'};
  function column({mode,reading:r}){
    const paintings=r.workIds.map((id,i)=>{
      const work=works.find(w=>w.id===id),[x,y]=r.scores[i];
      return `<figure><button type="button" data-look="${esc(id)}">${image(work)}</button>
        <figcaption>${esc(work.shortTitle||work.title)}<small>Appeal ${x}${y==null?'':' · Admiration '+y}</small></figcaption></figure>`;
    }).join('');
    return `<article style="--tone:${profileThreadColour({qualityKey:r.key})}">
      <div class="change">${esc(labels[mode]||experiments[mode])}</div>
      <div class="pair">${paintings}</div>
      <h3>${esc(r.insightTitle)}</h3><p>${esc(r.text)}</p>
      <a href="./sample.html?answer=${mode}" aria-label="Open full reading · ${esc(r.insightTitle)}">Open full reading ↗</a></article>`;
  }
  app.innerHTML=`<div class="reading-comparison">
    <header>Art Atlas</header>
    <h1>What changes a reading?</h1>
    <p>Keep all five favourites and every appeal score across ${results[0].count} rounds. <br>Change only how much you admire the technique.</p>
    <section aria-label="Changing admiration">${results.slice(0,3).map(column).join('')}</section>
    <h2>What if you liked different paintings?</h2>
    <p>Here the same ${results[3].count} sets of paintings stay in place. <br>Each time, a different quality gets higher marks for appeal.</p>
    <section aria-label="Changing appeal">${results.slice(3).map(column).join('')}</section>
  </div>`;
  const dialog=createArtworkDialog({dialog:document.getElementById('art-dialog'),content:document.getElementById('art-dialog-content'),image,esc,renderContext:renderArtworkContext});
  app.addEventListener('click',e=>{
    const trigger=e.target.closest('[data-look]');
    if(trigger)dialog.open(works.find(w=>w.id===trigger.dataset.look),{reveal:true});
  });
  return results;
}

export function mountSample(){
  const app=document.getElementById('app');
  const params=new URLSearchParams(location.search);
  if(params.has('compare'))return mountComparison(app);
  const data=buildSample(params.get('answer'));
  const {portrait}=data;
  app.innerHTML=renderTastePortrait({...data,image,esc,readOnly:true,continuation:{action:'sample-study',label:params.has('answer')?'Compare answers':'Go to study'}});
  const artworkDialog=createArtworkDialog({
    dialog:document.getElementById('art-dialog'),content:document.getElementById('art-dialog-content'),
    image,esc,renderContext:renderArtworkContext
  });
  const showArtwork=id=>artworkDialog.open(works.find(w=>w.id===id),{reveal:true});
  createProfileDetails({app,showArtwork});
  createProfileResponseTabs({app});
  createProfileReadingTabs({app});
  app.addEventListener('click',event=>{
    const trigger=event.target.closest('[data-action]');
    switch(trigger?.dataset.action){
      case 'deep-art':showArtwork(trigger.dataset.work);break;
      case 'deep-share':openProfileShare({portrait,works});break;
      case 'sample-study':location.assign(params.has('answer')?'./sample.html?compare':'./');break;
      case 'deep-home':location.assign('./profiles.html?types');break;
    }
  });
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
  return data;
}
