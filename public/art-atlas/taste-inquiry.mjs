import {personalReading,visualQualities} from './personal-reading.mjs';
import {buildSignature} from './taste-signature.mjs';
import {compareQualities} from './close-readings.mjs';
import REVIEWS from './artwork-attribute-reviews.json' with {type:'json'};
import {ARTWORK_ATTRIBUTE_DEFINITIONS} from './artwork-attribute-definitions.mjs';
import {resolveArtworkAttributes} from './artwork-quality-review.mjs';
import {collectTastePatternSources} from './taste-axes.mjs';
import {CONTINUOUS_PROTOCOL,withContinuousPreference,isContinuousPreferenceRound} from './continuous-preference.mjs';
import {sameOrdinalArtworkIdentity,artworkPreviewHashes} from './ordinal-preference-graph.mjs';
import {isStudyEligibleArtwork} from './study-eligibility.mjs';
import {compareAppealControls} from './appeal-investigations.mjs';

export const TASTE_INQUIRY_PROTOCOL='conditional-taste-inquiry-v1';
const keys=Object.keys(ARTWORK_ATTRIBUTE_DEFINITIONS);
const unique=a=>[...new Set(a)];
const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:0;
const clamp=n=>Math.max(0,Math.min(100,n));
const title=k=>ARTWORK_ATTRIBUTE_DEFINITIONS[k].label.toLowerCase();
const sentence=s=>s.slice(0,1).toUpperCase()+s.slice(1);
const short=w=>w.shortTitle||w.title;
const artist=w=>w.artistKnown!==false&&w.artist&&!/unknown|anonymous|unidentified/i.test(w.artist)?w.artist.trim().toLowerCase():null;
const pairKey=(a,b)=>JSON.stringify([a,b].sort());
const sign=(n,gap=10)=>Math.abs(n)<gap?0:Math.sign(n);
const identity=w=>({id:w.id,sourceUrl:w.sourceUrl,image:w.image,...(artworkPreviewHashes(w).length?{sha256:artworkPreviewHashes(w)[0]}:{})});
const baseSpecs=keys.map(driver=>({id:driver,driver,context:null}));
// These are fixed questions, not interactions fitted until a story looks good.
export const CONDITIONAL_TASTE_QUESTIONS=Object.freeze([
  ['depth-in-landscapes','layered-space','landscape',1],
  ['depth-beyond-landscapes','layered-space','landscape',0],
  ['marks-in-landscapes','visible-paint-marks','landscape',1],
  ['open-landscapes','open-expanse','landscape',1],
  ['detail-in-stories','material-detail','narrative-detail',1],
  ['rhythm-with-distortion','pattern-rhythm','expressive-distortion',1],
  ['geometry-without-landscape','geometric-structure','landscape',0],
  ['light-around-figures','dramatic-light','intimate-figures',1]
].map(([id,driver,context,contextValue])=>Object.freeze({id,driver,context,contextValue})));
const specs=[...baseSpecs,...CONDITIONAL_TASTE_QUESTIONS];
const inContext=(spec,v)=>!spec.context||v?.[spec.context]===spec.contextValue;
const name=spec=>title(spec.driver)+(spec.context?` ${spec.contextValue?'with':'without'} ${title(spec.context)}`:'');
const score=(spec,v)=>v?.[spec.driver]===null||v?.[spec.driver]===undefined||!inContext(spec,v)?null:spec.direction*(v[spec.driver]-.5)*2;
const prediction=(spec,a,b)=>{const x=score(spec,a),y=score(spec,b);return x===null||y===null?null:sign(x-y,.5);};

function reviewValues(works,reviews){
  return new Map(works.map(work=>{
    const review=resolveArtworkAttributes(work,{annotationReviews:reviews,currentWorks:works});
    return [work.id,{work,review,artist:artist(work),values:Object.fromEntries(keys.map(k=>[k,review?.attributes[k]?.status==='present'?1:review?.attributes[k]?.status==='absent'?0:null]))}];
  }));
}

function sourceState({works=[],rounds=[],answers={},annotationReviews=REVIEWS}={}){
  const byId=new Map(works.map(w=>[w.id,w]));
  const history=rounds.filter(r=>r.works?.every(w=>sameOrdinalArtworkIdentity(w,byId.get(w.id),{requireSource:true})));
  const sources=collectTastePatternSources({works,rounds:history,answers});
  const scope=sources.preferenceScopes.find(s=>s.channel==='personal-appeal');
  return {history,sources,sets:scope?.sets||[],checks:scope?.checks||[],rows:reviewValues(works,annotationReviews)};
}

function groupsFor(spec,sets,rows,{omitWorkId,equalVotes=false}={}){
  return sets.flatMap(set=>{
    const items=set.items.filter(i=>i.work.id!==omitWorkId&&inContext(spec,rows.get(i.work.id)?.values));
    const yes=items.filter(i=>rows.get(i.work.id)?.values[spec.driver]===1),no=items.filter(i=>rows.get(i.work.id)?.values[spec.driver]===0);
    if(!yes.length||!no.length)return [];
    const gap=mean(yes.map(i=>i.value))-mean(no.map(i=>i.value));
    const ordered=[...yes.flatMap(a=>no.map(b=>({a,b,gap:a.value-b.value})))].sort((a,b)=>Math.abs(b.gap)-Math.abs(a.gap));
    const example=ordered.find(pair=>Math.sign(pair.gap)===Math.sign(gap))||ordered[0];
    return [{roundId:set.entry.round.id,gap,vote:sign(gap),weight:equalVotes?sign(gap):Math.max(-1,Math.min(1,gap/40)),workIds:items.map(i=>i.work.id),example:{workIds:[example.a.work.id,example.b.work.id],values:[example.a.value,example.b.value]},artists:unique(items.map(i=>artist(i.work)).filter(Boolean))}];
  });
}

function summarize(spec,groups){
  const direction=sign(mean(groups.map(g=>g.weight)),.08),support=groups.filter(g=>g.vote===direction&&direction),counter=groups.filter(g=>g.vote===-direction&&direction),close=groups.filter(g=>!g.vote);
  const preferredArtists=unique(support.flatMap(g=>{const high=g.example.values[0]>g.example.values[1]?0:1;return [g.example.workIds[high]];}));
  return {...spec,direction,title:sentence((direction<0?'less emphasis on ':'')+name(spec)),groups,support,counter,close,independentSets:groups.length,supportingSets:support.length,opposingSets:counter.length,artistIds:preferredArtists,weight:Math.abs(mean(groups.map(g=>g.weight))),recurring:support.length>=3&&support.length>=2*(counter.length+close.length)};
}

const supportingArtists=(candidate,rows)=>unique(candidate.artistIds.map(id=>rows.get(id)?.artist).filter(Boolean)).length;

// Compare one pair per original set. Fix a plausible rival explanation
// before seeing scores, then match on the other known visual annotations.
// This describes the same answers from another angle and adds no votes.
const pairedFeatures=[
  ['visible-paint-marks','precise-rendering'],['layered-space','landscape'],
  ['open-expanse','narrative-detail'],['dramatic-light','theatrical-staging'],
  ['intimate-figures','human-relationships'],['geometric-structure','pattern-rhythm'],
  ['expressive-distortion','imagined-world'],['material-detail','visible-gesture']
];
export function matchedComparisons(driver,sets,rows){
  const rival=pairedFeatures.find(pair=>pair.includes(driver))?.find(k=>k!==driver);
  if(!rival)return null;
  const pairs=[];
  for(const {items,entry} of sets){
    let best=null;
    for(const a of items)for(const b of items){
      const x=rows.get(a.work.id)?.values,y=rows.get(b.work.id)?.values;
      if(x?.[driver]!==1||y?.[driver]!==0||![0,1].includes(x[rival])||x[rival]!==y[rival])continue;
      const known=keys.filter(k=>k!==driver&&k!==rival&&[0,1].includes(x[k])&&[0,1].includes(y[k]));
      if(known.length<6)continue;
      const similarity=known.reduce((n,k)=>n+(x[k]===y[k]?1:-1),0);
      const key=a.work.id+'|'+b.work.id;
      if(!best||similarity>best.similarity||similarity===best.similarity&&key<best.key)best={a,b,key,similarity};
    }
    if(!best)continue;
    const {a,b}=best;
    pairs.push({roundId:entry.round.id,workIds:[a.work.id,b.work.id],values:[a.value,b.value],
      detail:short(a.work)+' · '+a.value+' / '+short(b.work)+' · '+b.value,label:'Matched for '+title(rival),observation:rows.get(a.work.id).review?.attributes?.[driver]?.reason});
  }
  if(pairs.length<3||new Set(pairs.flatMap(p=>p.workIds.map(id=>rows.get(id).artist)).filter(Boolean)).size<3)return null;
  return {rival,pairs};
}

/** One fresh artwork contributes once. Selected checks never become discovery. */
export function buildTasteInquiry(options={}){
  const state=options.state||sourceState(options),{sets,rows}=state;
  const candidates=specs.map(spec=>summarize(spec,groupsFor(spec,sets,rows))).filter(c=>c.direction&&c.supportingSets);
  const checks=readTasteInquiryChecks({...options,state});
  const forecasts=evaluateAppealForecasts({...options,state});
  for(const c of candidates){
    c.artistCount=supportingArtists(c,rows);
    c.recurring=c.recurring&&c.artistCount>=3;
    c.prospectiveChecks=checks.filter(check=>!check.sourceChanged&&check.predictions.some(p=>p.id===c.id&&p.direction===c.direction));
    c.confirmations=c.prospectiveChecks.filter(check=>check.outcome==='separated'&&check.predictions.find(p=>p.id===c.id).prediction===check.actual);
    c.reversals=c.prospectiveChecks.filter(check=>check.outcome==='separated'&&check.predictions.find(p=>p.id===c.id).prediction!==check.actual);
    c.repeatReversals=state.checks.filter(check=>check.entry.round.evidence?.repeatOf).flatMap(check=>{
      const ids=r=>r.works.map(w=>w.id).sort().join('|');
      let source=state.history.find(r=>r.id===check.entry.round.evidence.repeatOf),visited=new Set();
      while(source?.evidence?.repeatOf&&!visited.has(source.id)){visited.add(source.id);source=state.history.find(r=>r.id===source.evidence.repeatOf);}
      const original=c.support.find(g=>g.roundId===source?.id);
      if(!source||ids(source)!==ids(check.entry.round)||!original)return [];
      // A partially fresh discovery supplied only this subset. Compare the
      // repeat on that same subset, never on additional previously rated works.
      const aligned={...check,items:check.items.filter(item=>original.workIds.includes(item.work.id))};
      return groupsFor(c,[aligned],state.rows).filter(g=>g.vote===-c.direction).map(g=>({...g,sourceRoundId:source.id}));
    });
    c.forecastChecks=forecasts.records.flatMap(record=>{
      const test=record.conditional.find(test=>test.id===c.id&&test.direction===c.direction);
      if(!test)return [];
      const informative=test.pairs.filter(pair=>pair.predicted!==0),support=informative.filter(pair=>pair.actual===pair.predicted),opposing=informative.filter(pair=>pair.actual===-pair.predicted);
      const supporting=support.length>0&&support.length>=2*opposing.length,opposed=opposing.length>0&&opposing.length>=2*support.length;
      const paired=(opposed?opposing:support)[0],artists=paired?paired.workIds.map(id=>rows.get(id)?.artist):[];
      if(!paired||artists.some(a=>!a)||artists[0]===artists[1])return [];
      return [{roundId:record.roundId,workIds:paired.workIds,values:paired.workIds.map(id=>record.values.find(v=>v.workId===id).actual),prediction:paired.predicted,supporting,opposing:opposed,sourceRole:'prospectively-forecast-discovery',independentDiscoveryVotes:1}];
    });
    const forecastSupport=c.forecastChecks.filter(t=>t.supporting),forecastCounter=c.forecastChecks.filter(t=>t.opposing);
    c.forecastSupported=forecastSupport.length>0&&forecastSupport.length>=2*forecastCounter.length;
    c.forecastReversals=forecastCounter;
    c.summaryEligible=c.recurring&&(c.confirmations.some(check=>check.newArtistTransfer)||c.forecastSupported)&&!c.reversals.length&&!c.repeatReversals.length&&!forecastCounter.length;
    c.status=c.reversals.length||c.repeatReversals.length||forecastCounter.length?'mixed':c.summaryEligible?'supported':'provisional';
    c.rivals=candidates.filter(other=>other.id!==c.id&&(other.driver===c.driver||other.support.some(g=>c.support.some(h=>g.roundId===h.roundId)))).sort((a,b)=>b.supportingSets-a.supportingSets).slice(0,4).map(other=>({id:other.id,title:other.title,direction:other.direction}));
    c.unresolved=['Artist, handling, subject and prior familiarity can vary together.','The annotations describe the image; they do not identify what caught your eye.'];
    c.boundary=c.context?`This account concerns works ${c.contextValue?'with':'without'} ${title(c.context)}. Other subjects need their own comparison.`:'A contrast in this sample does not apply to every painting with the same quality.';
    const outside=c.context?groupsFor({...c,contextValue:1-c.contextValue},sets,rows):[];
    c.outsideContext={sets:outside.length,agreeing:outside.filter(g=>g.vote===c.direction).length,opposing:outside.filter(g=>g.vote===-c.direction).length,open:outside.filter(g=>!g.vote).length};
    if(c.recurring&&c.status!=='mixed'&&c.outsideContext.opposing>=3){
      const opposite=summarize({...c,contextValue:1-c.contextValue},outside);
      const artistCount=supportingArtists(opposite,rows);
      if(opposite.recurring&&opposite.direction===-c.direction&&artistCount>=3){
        c.contextContrast={direction:opposite.direction,contextValue:opposite.contextValue,
          support:opposite.support,counter:opposite.counter,artistCount,independentSets:opposite.independentSets};
      }
    }
  }
  candidates.sort((a,b)=>Number(b.summaryEligible)-Number(a.summaryEligible)||Number(a.status==='mixed')-Number(b.status==='mixed')||b.supportingSets-a.supportingSets||b.weight-a.weight||a.id.localeCompare(b.id));
  const challenged=new Set(candidates.filter(c=>(c.status==='mixed'&&!c.context)||c.contextContrast).map(c=>c.driver));
  if(options.includeSignature)for(const c of candidates){
    if(!c.context&&c.recurring)c.matched=matchedComparisons(c.driver,sets,rows);
  }
  const contrasts=compareQualities(sets,rows).filter(reading=>!reading.features.some(key=>challenged.has(key)));
  return {protocol:TASTE_INQUIRY_PROTOCOL,candidates,checks,contrasts,...(options.includeSignature?{signature:buildSignature({sets,rows,candidates,checks:state.checks}),
    qualities:visualQualities(candidates,challenged),reading:personalReading({sets,rows,candidates,maps:options.responseMaps,history:state.history,challenged})}:{}),discoverySets:sets.length,discoveryWorkIds:unique(sets.flatMap(s=>s.items.map(i=>i.work.id))),limits:['These reporting gates and comparison costs are editorial starting rules, not probabilities.','Discovery associations and selected prospective checks have separate denominators.']};
}

export function qualifyAppealPatterns(patterns,inquiry){
  return patterns.map(pattern=>{
    if(pattern.channel!=='personal-appeal')return pattern;
    const candidate=inquiry.candidates.find(c=>c.id===pattern.qualityKey&&c.direction===pattern.direction);
    const passed=candidate?.summaryEligible||pattern.investigation?.status==='transferred-once';
    if(passed&&candidate?.status!=='mixed')return pattern;
    return {...pattern,status:candidate?.status==='mixed'?'mixed':'provisional',summaryEligible:false,overallEligible:false,prospectiveStatus:candidate?.status==='mixed'?'challenged':'not-yet-established'};
  });
}

// A small ridge regression supplies a global predictive benchmark. It cannot
// turn its correlated coefficients into reasons for a participant's choice.
export function fitGlobalAppealBaseline({sets=[],rows}={}){
  const items=sets.flatMap(set=>set.items.map(item=>({...item,weight:1/set.items.length})));
  const means=keys.map(k=>{const known=items.filter(i=>rows.get(i.work.id)?.values[k]!==null),weight=known.reduce((s,i)=>s+i.weight,0);return weight?known.reduce((s,i)=>s+i.weight*rows.get(i.work.id).values[k],0)/weight:0;});
  const vector=id=>keys.map((k,j)=>(rows.get(id)?.values[k]??means[j])-means[j]);
  const total=items.reduce((s,i)=>s+i.weight,0),intercept=total?items.reduce((s,i)=>s+i.value*i.weight,0)/total:50;
  const beta=keys.map(()=>0),vectors=items.map(i=>vector(i.work.id));
  for(let pass=0;pass<40;pass++)for(let j=0;j<keys.length;j++){
    let numerator=0,denominator=4;
    items.forEach((i,n)=>{const x=vectors[n],other=x.reduce((s,v,k)=>s+(k===j?0:v*beta[k]),0);numerator+=i.weight*x[j]*(i.value-intercept-other);denominator+=i.weight*x[j]*x[j];});
    beta[j]=numerator/denominator;
  }
  return {kind:'set-weighted-ridge',intercept,keys:[...keys],means,beta,trainingSets:sets.length,predict:id=>clamp(intercept+vector(id).reduce((s,v,j)=>s+v*beta[j],0))};
}

function localAppealPrediction(id,state){
  const target=state.rows.get(id),neighbours=state.sets.flatMap(s=>s.items).flatMap(item=>{
    const row=state.rows.get(item.work.id),known=keys.filter(k=>target?.values[k]!==null&&row?.values[k]!==null);
    return known.length>=8?[{value:item.value,artist:row.artist,distance:mean(known.map(k=>Math.abs(target.values[k]-row.values[k])))}]:[];
  }).sort((a,b)=>a.distance-b.distance),used=new Set(),chosen=[];
  for(const n of neighbours){if(!n.artist||used.has(n.artist))continue;used.add(n.artist);chosen.push(n);if(chosen.length===3)break;}
  return chosen.length>=2?mean(chosen.map(n=>n.value)):null;
}

function trainingSnapshot(state,answers){
  return state.sets.map(set=>({roundId:set.entry.round.id,workIds:set.entry.round.works.map(w=>w.id),works:set.entry.round.works.map(identity),positions:structuredClone(answers[set.entry.round.id].positions)}));
}
function trainingChanged(test,state,answers){
  const sources=new Map(state.sources.entries.map(entry=>[entry.round.id,entry]));
  if(!Array.isArray(test.training)||test.training.length<3)return true;
  return test.training.some(t=>{const entry=sources.get(t.roundId);return !entry||!state.sets.some(s=>s.entry.round.id===t.roundId)||!isContinuousPreferenceRound(entry.round)||Object.keys(t.positions||{}).length!==entry.round.works.length||entry.round.works.some(w=>t.positions[w.id]!==answers[t.roundId]?.positions[w.id])||!Array.isArray(t.works)||JSON.stringify(t.workIds)!==JSON.stringify(entry.round.works.map(w=>w.id))||t.works.some(w=>!entry.round.works.some(current=>sameOrdinalArtworkIdentity(w,current,{requireSource:true})));});
}

/** Freeze only at presentation time. These are ordinary curated discoveries,
 * held out from training, not a random sample of the collection. */
export function freezeAppealForecast({round,works,rounds=[],answers={},annotationReviews=REVIEWS}={}){
  if(!isContinuousPreferenceRound(round)||round.evidence?.appealForecast||round.evidence?.role!=='discovery'||answers[round.id])return round;
  const state=sourceState({works,rounds,answers,annotationReviews});
  if(state.sets.length<3)return round;
  const batch=round.evidence?.batchIndex??Math.floor(((Number(round.id?.slice(8))||1)-1)/50);
  if(rounds.filter(r=>r.evidence?.appealForecast&&r.evidence.appealForecast.batchIndex===batch).length>=2)return round;
  const seen=new Set(state.sources.entries.filter(e=>isContinuousPreferenceRound(e.round)).flatMap(e=>e.round.works.map(w=>w.id)));
  if(round.works.some(w=>seen.has(w.id)))return round;
  const baseline=fitGlobalAppealBaseline(state);
  const conditionalForecasts=buildTasteInquiry({works,rounds,answers,annotationReviews,state}).candidates.filter(c=>c.recurring).slice(0,3).map(c=>({id:c.id,direction:c.direction,scores:Object.fromEntries(round.works.map(w=>[w.id,score(c,state.rows.get(w.id)?.values)]))}));
  return {...round,evidence:{...round.evidence,appealForecast:{protocol:TASTE_INQUIRY_PROTOCOL,design:'ordinary-curated-discovery',batchIndex:batch,frozenBeforeAnswer:true,training:trainingSnapshot(state,answers),predictions:Object.fromEntries(round.works.map(w=>[w.id,baseline.predict(w.id)])),localPredictions:Object.fromEntries(round.works.map(w=>[w.id,localAppealPrediction(w.id,state)])),conditionalForecasts,meanPrediction:baseline.intercept,model:{kind:baseline.kind,keys:baseline.keys,means:baseline.means,beta:baseline.beta},targetWorks:round.works.map(identity)}}};
}

export function evaluateAppealForecasts(options={}){
  const state=options.state||sourceState(options),records=[];
  for(const {round,answer}of state.sources.entries){
    const f=round.evidence?.appealForecast;
    if(f?.protocol!==TASTE_INQUIRY_PROTOCOL||!f.frozenBeforeAnswer||!isContinuousPreferenceRound(round)||trainingChanged(f,state,options.answers||{}))continue;
    if(JSON.stringify(f.targetWorks?.map(w=>w.id))!==JSON.stringify(round.works.map(w=>w.id))||!f.targetWorks?.every(w=>round.works.some(current=>sameOrdinalArtworkIdentity(w,current,{requireSource:true}))))continue;
    if(f.training.some(t=>state.sources.entries.find(e=>e.round.id===t.roundId)?.index>=state.sources.entries.find(e=>e.round.id===round.id)?.index)||f.training.some(t=>t.workIds.some(id=>round.works.some(w=>w.id===id))))continue;
    const values=round.works.map(w=>({workId:w.id,actual:answer.positions[w.id],predicted:f.predictions[w.id]}));
    if(values.some(v=>!Number.isFinite(v.predicted)))continue;
    const pairs=values.flatMap((a,i)=>values.slice(i+1).map(b=>({actual:sign(a.actual-b.actual),predicted:sign(a.predicted-b.predicted)})));
    const localValues=values.filter(v=>Number.isFinite(f.localPredictions?.[v.workId]));
    const conditional=(f.conditionalForecasts||[]).map(c=>{
      const pairs=values.flatMap((a,i)=>values.slice(i+1).flatMap(b=>Number.isFinite(c.scores[a.workId])&&Number.isFinite(c.scores[b.workId])?[{workIds:[a.workId,b.workId],actual:sign(a.actual-b.actual),predicted:sign(c.scores[a.workId]-c.scores[b.workId],.5)}]:[]));
      return {id:c.id,direction:c.direction,knownPairs:pairs.length,pairs,setAgreement:pairs.length?mean(pairs.map(p=>Number(p.actual===p.predicted))):null};
    });
    records.push({roundId:round.id,design:f.design,values,mae:mean(values.map(v=>Math.abs(v.actual-v.predicted))),localMae:localValues.length===values.length?mean(localValues.map(v=>Math.abs(v.actual-f.localPredictions[v.workId]))):null,meanOnlyMae:mean(values.map(v=>Math.abs(v.actual-f.meanPrediction))),pairs,conditional,independentSetCount:1});
  }
  const local=records.filter(r=>r.localMae!==null);
  const conditionalIds=unique(records.flatMap(r=>r.conditional.map(c=>c.id))),conditional=conditionalIds.map(id=>{const sets=records.flatMap(r=>r.conditional.filter(c=>c.id===id&&c.setAgreement!==null));return {id,sets:sets.length,meanSetAgreement:sets.length?mean(sets.map(s=>s.setAgreement)):null};});
  return {records,sets:records.length,mae:records.length?mean(records.map(r=>r.mae)):null,localSets:local.length,localMae:local.length?mean(local.map(r=>r.localMae)):null,meanOnlyMae:records.length?mean(records.map(r=>r.meanOnlyMae)):null,conditional,scope:'Prospective error on ordinary curated discovery sets. Not collection-wide accuracy; no calibration claim.'};
}

/** Seek a disagreement that is worth the cost of two paintings. If none is
 * eligible, the caller spends the flexible slot on independent discovery. */
export function selectTasteInquiry({id,works=[],rounds=[],answers={},candidateIds,avoidIds=[],mode='transfer',annotationReviews=REVIEWS}={}){
  const options={works,rounds,answers,annotationReviews},state=sourceState(options),model=buildTasteInquiry({...options,state});
  if(state.sets.length<3)return null;
  const allowed=new Set(candidateIds||works.map(w=>w.id)),avoid=new Set(avoidIds),rated=new Set(state.sources.entries.filter(e=>isContinuousPreferenceRound(e.round)).flatMap(e=>e.round.works.map(w=>w.id)));
  const seenPairs=new Set(rounds.filter(r=>isContinuousPreferenceRound(r)).flatMap(r=>r.works.flatMap((w,i)=>r.works.slice(i+1).map(v=>pairKey(w.id,v.id)))));
  const used=new Set(rounds.flatMap(r=>r.evidence?.tasteInquiry?[r.evidence.tasteInquiry.focus]:[]));
  // Prioritise questions the profile can actually distinguish. A long run
  // of similar works should not crowd out an untested rival indefinitely.
  const focusKeys=new Set(model.contrasts[0]?.features||[]);
  const priority=c=>Math.min(c.supportingSets,6)+Number(c.recurring)*3+
    Number(focusKeys.has(c.driver))*2-Number(c.summaryEligible)*3-Number(c.status==='mixed')*4;
  const hypotheses=model.candidates.filter(c=>c.supportingSets>=2&&c.supportingSets>c.opposingSets)
    .sort((a,b)=>priority(b)-priority(a)).slice(0,10);
  const pool=[...state.rows.values()].filter(r=>r.review&&r.artist&&allowed.has(r.work.id)&&!avoid.has(r.work.id)&&isStudyEligibleArtwork(r.work));
  const shortlist=pool.sort((a,b)=>Number(rated.has(a.work.id))-Number(rated.has(b.work.id))||a.work.id.localeCompare(b.work.id)).slice(0,160);
  const trainingArtists=new Set(state.sets.flatMap(s=>s.items.map(i=>artist(i.work)).filter(Boolean)));
  let best=null;
  for(let h=0;h<hypotheses.length;h++)for(let j=h+1;j<hypotheses.length;j++){
    const rivals=[hypotheses[h],hypotheses[j]];
    if(!rivals.some(r=>r.recurring))continue;
    const focus=mode+':'+rivals.map(r=>r.id+':'+r.direction).sort().join('|');
    if(used.has(focus))continue;
    for(let a=0;a<shortlist.length;a++)for(let b=a+1;b<shortlist.length;b++){
      const left=shortlist[a],right=shortlist[b],workIds=[left.work.id,right.work.id];
      if(seenPairs.has(pairKey(...workIds))||workIds.every(id=>rated.has(id)))continue;
      if(mode==='within-artist'?left.artist!==right.artist:left.artist===right.artist)continue;
      if(mode!=='within-artist'&&workIds.some(id=>rated.has(id)))continue;
      const predictions=rivals.map(r=>prediction(r,left.values,right.values));
      // Context differences have no measured subject intercept. They cannot
      // settle a driver effect by treating an out-of-context work as neutral.
      if(rivals.some(r=>r.context&&(!inContext(r,left.values)||!inContext(r,right.values))))continue;
      if(predictions.includes(null)||predictions[0]===predictions[1])continue;
      const drivers=unique(rivals.flatMap(r=>[r.driver,r.context].filter(Boolean))),controls=compareAppealControls(left,right,drivers);
      if(!controls.usable)continue;
      const knownSubjects=left.values.landscape!==null&&right.values.landscape!==null;
      const sameSubject=knownSubjects&&left.values.landscape===right.values.landscape;
      const newArtists=!trainingArtists.has(left.artist)&&!trainingArtists.has(right.artist);
      const cost=2+Number(!sameSubject)+controls.differences.length*.2;
      const direct=rivals.every(r=>focusKeys.has(r.driver)) && rivals[0].driver!==rivals[1].driver;
      const utility=(priority(rivals[0])+priority(rivals[1])+Number(direct)*4+Number(newArtists)*3+Number(sameSubject)*2+Number(predictions[0]*predictions[1]===-1)*3)/cost;
      if(!best||utility>best.utility)best={rivals,focus,left,right,predictions,controls,newArtists,utility,cost,sameSubject};
    }
  }
  if(!best)return null;
  const targetWorks=[best.left.work,best.right.work],baseline=fitGlobalAppealBaseline(state);
  const test={protocol:TASTE_INQUIRY_PROTOCOL,focus:best.focus,mode,frozenBeforeAnswer:true,training:trainingSnapshot(state,answers),predictions:best.rivals.map((r,i)=>({id:r.id,driver:r.driver,context:r.context,contextValue:r.contextValue,direction:r.direction,title:r.title,prediction:best.predictions[i],supportingRoundIds:r.support.map(g=>g.roundId)})),targetWorks:structuredClone(targetWorks),targetValues:Object.fromEntries([best.left,best.right].map(r=>[r.work.id,r.values])),controls:best.controls,newArtistTransfer:best.newArtists&&mode!=='within-artist',sameSubject:best.sameSubject,cost:best.cost,selectionScore:best.utility,baselinePredictions:Object.fromEntries(targetWorks.map(w=>[w.id,baseline.predict(w.id)])),previouslyRatedIds:targetWorks.filter(w=>rated.has(w.id)).map(w=>w.id)};
  const reason=`Compare ${targetWorks.map(short).join(' and ')} to separate ${best.rivals.map(r=>r.title).join(' from ')}.`;
  return {round:withContinuousPreference({id,kind:'spectrum',criterion:'preference',works:targetWorks,evidence:{construct:'preference',family:'individual-choice',role:'probe',unconditional:true,tasteInquiry:test}}),focus:best.focus,reason,sourceRoundIds:unique(best.rivals.flatMap(r=>r.support.map(g=>g.roundId)))};
}

export function readTasteInquiryChecks(options={}){
  const state=options.state||sourceState(options),answers=options.answers||{},out=[];
  for(const {round,answer}of state.sources.entries){
    const t=round.evidence?.tasteInquiry;
    if(t?.protocol!==TASTE_INQUIRY_PROTOCOL||!t.frozenBeforeAnswer||!isContinuousPreferenceRound(round)||t.predictions?.length!==2||round.works.length!==2||!Array.isArray(t.training)||!t.targetValues)continue;
    if(round.evidence.role!=='probe'||JSON.stringify(t.targetWorks?.map(w=>w.id))!==JSON.stringify(round.works.map(w=>w.id))||!t.targetWorks?.every(w=>round.works.some(current=>sameOrdinalArtworkIdentity(w,current,{requireSource:true}))))continue;
    if(t.controls?.usable!==true||t.training.some(source=>state.sources.entries.find(e=>e.round.id===source.roundId)?.index>=state.sources.entries.find(e=>e.round.id===round.id)?.index))continue;
    if(t.predictions.some(p=>!specs.some(spec=>spec.id===p.id&&spec.driver===p.driver&&spec.context===p.context&&spec.contextValue===p.contextValue)||![1,-1].includes(p.direction)||prediction(p,t.targetValues[round.works[0].id],t.targetValues[round.works[1].id])!==p.prediction)||t.predictions[0].prediction===t.predictions[1].prediction)continue;
    const workIds=round.works.map(w=>w.id),values=workIds.map(id=>answer.positions[id]),signedGap=values[0]-values[1],actual=sign(signedGap);
    const index=state.sources.entries.find(e=>e.round.id===round.id).index,priorRated=new Set(state.sources.entries.filter(e=>e.index<index&&isContinuousPreferenceRound(e.round)).flatMap(e=>e.round.works.map(w=>w.id)));
    const targetArtists=round.works.map(artist),trainingArtists=t.training.flatMap(source=>state.sources.entries.find(e=>e.round.id===source.roundId)?.round.works.map(artist).filter(Boolean)||[]);
    const newArtistTransfer=t.mode==='transfer'&&targetArtists.every(a=>a&&!trainingArtists.includes(a))&&targetArtists[0]!==targetArtists[1]&&workIds.every(id=>!priorRated.has(id));
    const contextEligible=t.predictions.every(p=>!p.context||workIds.every(id=>inContext(p,t.targetValues[id])));
    out.push({...t,newArtistTransfer:newArtistTransfer&&contextEligible,roundId:round.id,workIds,values,signedGap,actual,outcome:actual?'separated':'close',sourceChanged:trainingChanged(t,state,answers),independentDiscoveryVote:false});
  }
  return out;
}

function groupEvidence(group,byId,label='Captured personal appeal'){
  return {roundId:group.roundId,label,workIds:group.example.workIds,
    detail:group.example.workIds.map((id,i)=>`${short(byId.get(id))} ${group.example.values[i]} / 100`).join(' · '),
    responseGap:Math.abs(group.gap)};
}

function describeContextContrast(candidate,byId){
  const opposite=candidate.contextContrast;
  const sides=[candidate,opposite].sort((a,b)=>b.contextValue-a.contextValue);
  const feature=title(candidate.driver);
  const figures=sides.map(side=>{
    const qualifier=side.contextValue?'with':'without';
    const label=sentence(`${qualifier} ${title(candidate.context)}`);
    const interest=`paintings ${side.direction>0?'with':'without'} ${feature}`;
    const preferred=side.direction>0?0:1,example=side.support[0].example;
    const works=[preferred,1-preferred].map(index=>({workId:example.workIds[index],value:example.values[index]}));
    return {label,interest,works,roundId:side.support[0].roundId,
      supportingSets:side.support.length,comparedSets:side.independentSets};
  });
  const support=sides.flatMap((side,i)=>side.support.map(group=>groupEvidence(group,byId,figures[i].label)));
  const counter=sides.flatMap((side,i)=>side.counter.map(group=>groupEvidence(group,byId,`Other result in ${figures[i].label.toLowerCase()}`)));
  const headline=candidate.context==='landscape'
    ?`${sentence(feature)} drew ${sides[0].direction>0?'higher':'lower'} ratings in natural settings`
    :`${sentence(feature)} drew different ratings with ${title(candidate.context)}`;
  const text=figures.map(group=>`${group.label}, ${group.interest} scored higher in ${group.supportingSets} of ${group.comparedSets} comparison groups.`).join(' ');
  return {
    id:'inquiry-context-contrast-'+candidate.context+'-'+candidate.driver,
    module:'conditional-appeal',qualityKey:candidate.driver,title:headline,headline,text,
    status:'supported',recurring:true,summaryEligible:false,claimScope:'observed-context-contrast',
    supportingSetCount:unique(support.map(group=>group.roundId)).length,
    profileAnchorId:'profile-category-appeal',priority:19,channel:'personal-appeal',
    measurementScope:CONTINUOUS_PROTOCOL,contextComparisons:figures,
    displayWorkIds:figures.flatMap(group=>group.works.map(work=>work.workId)),
    displayNotes:Object.fromEntries(figures.flatMap(group=>group.works.map(work=>[
      work.workId,{description:`Personal appeal ${work.value} / 100`,basis:group.label}
    ]))),
    support,counter,sourceRoundIds:unique([...support,...counter].map(group=>group.roundId)),
    competingExplanations:candidate.rivals.map(rival=>rival.title),alternatives:candidate.unresolved,
    boundary:'Each comparison uses the original appeal scores within one setting.',
    nextQuestion:'Does this difference hold when the paintings are more closely matched?'
  };
}

export function inquiryObservations(inquiry,works){
  const byId=new Map(works.map(w=>[w.id,w]));
  const balance=candidate=>candidate.contextContrast?Math.min(candidate.support.length,candidate.contextContrast.support.length):0;
  const ranked=[...inquiry.candidates].sort((a,b)=>balance(b)-balance(a));
  const selected=ranked.slice(0,1);
  for (const candidate of ranked.slice(1)) {
    if (selected.length === 3 || !candidate.recurring || candidate.status === 'mixed') continue;
    const rounds = new Set(candidate.support.map(group => group.roundId));
    const overlaps = selected.some(other =>
      other.driver === candidate.driver ||
      other.support.filter(group => rounds.has(group.roundId)).length /
        Math.max(candidate.support.length, other.support.length) >= .8);
    if (!overlaps) selected.push(candidate);
  }
  // Keep a genuinely weakened explanation available alongside the stronger ones.
  const weakened=inquiry.candidates.find(c=>c.status==='mixed'&&!selected.includes(c));
  if(weakened)selected.push(weakened);
  const shown=new Set();
  return selected.map(c=>{
    if(c.contextContrast)return describeContextContrast(c,byId);
    const reuse=g=>g.example.workIds.filter(id=>shown.has(id)).length;
    const ordered=[...c.support].sort((a,b)=>reuse(a)-reuse(b)||Math.abs(b.gap)-Math.abs(a.gap));
    const example=ordered[0]?.example;if(!example)return null;
    example.workIds.forEach(id=>shown.add(id));
    const preferred=example.values[0]>example.values[1]?0:1,foil=1-preferred;
    const evidence=group=>groupEvidence(group,byId);
    const transfer=c.confirmations.findLast(check=>check.newArtistTransfer),confirmation=transfer||c.confirmations.at(-1),forecast=c.forecastChecks.findLast(check=>check.supporting);
    const names=example.workIds.map(id=>short(byId.get(id)));
    const repeat=c.repeatReversals.at(-1),forecastReversal=c.forecastReversals.at(-1);
    const quality=c.driver==='visible-paint-marks'?'visible marks':title(c.driver);
    const direction=c.direction>0?'higher':'lower';
    const scope=c.context?` ${c.contextValue?'with':'without'} ${title(c.context)}`:'';
    const lead=`You rated ${names[preferred]} ${Math.abs(example.values[preferred]-example.values[foil])} points above ${names[foil]}.`;
    const trend=`Paintings with ${quality} scored ${direction} on average in ${c.supportingSets} of ${c.independentSets} sets${scope}.`;
    const reversal=repeat?.example||forecastReversal||c.reversals.at(-1);
    let text;
    if(reversal){
      const winner=reversal.values[0]>reversal.values[1]?0:1;
      const work=i=>short(byId.get(reversal.workIds[i]));
      text=`${c.recurring?trend:lead} ${repeat?'A return to the same works':'A later prediction'} went the other way. You preferred ${work(winner)} to ${work(1-winner)} by ${Math.abs(reversal.values[0]-reversal.values[1])} points.`;
    }else if(c.recurring){
      text=`${lead} ${trend}`;
      if(c.summaryEligible)text+=confirmation?.newArtistTransfer?' The pattern held when you saw a new artist.':' The same pattern predicted a later choice.';
    }else text=lead+' A single comparison leaves the reason open.';
    const matched=c.matched&&!reversal?{
      ...c.matched,
      wins:c.matched.pairs.filter(p=>sign(p.values[0]-p.values[1])===c.direction).length,
      direction,quality,rivalLabel:title(c.matched.rival)
    }:null;
    const counterId=c.counter[0]?.example.workIds[c.direction>0?1:0]||c.reversals.at(-1)?.workIds[0],displayWorkIds=unique([example.workIds[preferred],example.workIds[foil],counterId].filter(Boolean));
    const checkEvidenceFor=(check,label)=>({roundId:check.roundId,label,sourceRole:'probe',workIds:check.workIds,detail:'Before your answer, '+check.predictions.map(p=>p.title+' predicted '+(p.prediction===0?'close appeal':short(byId.get(check.workIds[p.prediction>0?0:1])))).join('; ')+'. Your appeal ratings: '+check.workIds.map((id,i)=>`${short(byId.get(id))}: ${check.values[i]}`).join('; ')+'.'});
    const checkEvidence=confirmation?[checkEvidenceFor(confirmation,confirmation.newArtistTransfer?'Frozen new-artist transfer check':'Frozen local check')]:[];
    if(forecast)checkEvidence.push({roundId:forecast.roundId,label:'Direction predicted before a later discovery set',sourceRole:forecast.sourceRole,workIds:forecast.workIds,detail:'The direction was recorded before your answer. '+forecast.workIds.map((id,i)=>`${short(byId.get(id))}: ${forecast.values[i]}`).join('; ')+'. This discovery group is counted once, not as an extra independent confirmation.'});
    const forecastCounterEvidence=forecastReversal?[{roundId:forecastReversal.roundId,label:'A later forecast went the other way',sourceRole:forecastReversal.sourceRole,workIds:forecastReversal.workIds,detail:'The direction was recorded before your answer. '+forecastReversal.workIds.map((id,i)=>`${short(byId.get(id))}: ${forecastReversal.values[i]}`).join('; ')+'. This discovery group is counted once.'}]:[];
    const repeatEvidence=repeat?[{...evidence(repeat),label:'Delayed repeat went the other way',sourceRole:'repeat',detail:'Later appeal: '+repeat.example.workIds.map((id,i)=>`${short(byId.get(id))}: ${repeat.example.values[i]}`).join('; ')+'. This is a related return to '+repeat.sourceRoundId+', not another discovery set.'}]:[];
    const positiveHeadlines={'layered-space':'You tend to favour scenes with depth','open-expanse':'You often favour room and open space','visible-paint-marks':'Visible strokes and lines draw you in','geometric-structure':'Clear structure recurs in your higher ratings','material-detail':'Fine surface detail often leads your comparisons','dramatic-light':'Selective light often leads your comparisons','narrative-detail':'Story-rich scenes recur in your higher ratings',landscape:'Natural settings often lead your comparisons'};
    const scoped=c.context?`${c.contextValue?'with':'without'} ${title(c.context)}`:'';
    const tested=c.direction>0?(positiveHeadlines[c.driver]||`Your higher ratings often favour ${title(c.driver)}`):`You tend to rate ${title(c.driver)} lower`;
    const scopePrefix=c.context?`In works ${scoped}, `:'';
    const testedHeadline=scopePrefix?scopePrefix+tested[0].toLowerCase()+tested.slice(1):tested;
    const headline=c.recurring?c.status==='mixed'?`${c.title} recurs, with an important exception`:c.summaryEligible?testedHeadline:`Higher scores for ${c.title.toLowerCase()}`:`You preferred ${names[preferred]} to ${names[foil]}`;
    const takeaway=c.recurring&&c.status!=='mixed'&&!c.context&&c.direction>0&&c.driver==='visible-paint-marks'
      ?'You usually preferred paintings where you could see the individual strokes.'
      :headline+'.';
    return {id:'inquiry-'+c.id,module:'conditional-appeal',qualityKey:c.driver,title:c.title,headline,takeaway,text,matched,status:c.status==='mixed'?'mixed':c.recurring?'supported':'provisional',recurring:c.recurring,summaryEligible:c.summaryEligible,supportingSetCount:c.supportingSets,supportingArtistCount:c.artistCount,profileAnchorId:'profile-category-appeal',claimScope:c.summaryEligible?'recurring-and-prospectively-checked':c.recurring?'observed-recurrence':'named-comparison',priority:c.summaryEligible?18:c.recurring?15:c.status==='mixed'?12:11,channel:'personal-appeal',displayWorkIds,displayNotes:Object.fromEntries(example.workIds.map((id,i)=>[id,{description:`Appeal · ${example.values[i]} / 100`,basis:''}])),displayRoles:Object.fromEntries(displayWorkIds.map(id=>[id,id===counterId?'counterexample':id===example.workIds[foil]?'comparison':'support'])),support:[...ordered.map(evidence),...checkEvidence],counter:[...c.counter.map(evidence),...c.reversals.slice(-1).map(t=>checkEvidenceFor(t,'Prospective counterexample')),...forecastCounterEvidence,...repeatEvidence],sourceRoundIds:unique([...c.support,...c.counter,...c.repeatReversals].map(g=>g.roundId).concat(c.prospectiveChecks.map(t=>t.roundId),c.forecastChecks.map(t=>t.roundId))),competingExplanations:c.rivals.map(r=>r.title),alternatives:c.unresolved,boundary:c.boundary,nextQuestion:c.context?'Would this distinction hold outside this subject?':'Would the same distinction hold within one artist?'};
  }).filter(Boolean);
}

/** Perturb whole sources, artists and an annotation, never pair pseudo-votes. */
export function inquirySensitivity(options={}){
  const state=sourceState(options),model=buildTasteInquiry(options),lead=model.candidates[0];
  if(!lead)return {leadingId:null,variants:[]};
  const influential=[...lead.groups].sort((a,b)=>Math.abs(b.gap)-Math.abs(a.gap))[0],artistCounts=new Map();
  for(const g of lead.support)for(const a of g.artists)artistCounts.set(a,(artistCounts.get(a)||0)+1);
  const influentialArtist=[...artistCounts].sort((a,b)=>b[1]-a[1])[0]?.[0],workId=influential.example.workIds[0];
  const variants=[
    ['one-set-withheld',state.sets.filter(s=>s.entry.round.id!==influential.roundId),state.rows,{}],
    ['one-artist-withheld',state.sets.map(s=>({...s,items:s.items.filter(i=>artist(i.work)!==influentialArtist)})),state.rows,{}],
    ['equal-direction-votes',state.sets,state.rows,{equalVotes:true}],
    ['one-review-withheld',state.sets,state.rows,{omitWorkId:workId}]
  ].map(([kind,sets,rows,args])=>{
    const revised=specs.map(spec=>{
      const c=summarize(spec,groupsFor(spec,sets,rows,args));
      c.artistCount=supportingArtists(c,rows);
      c.recurring=c.recurring&&c.artistCount>=3;return c;
    }).filter(c=>c.direction&&c.supportingSets).sort((a,b)=>b.supportingSets-a.supportingSets||b.weight-a.weight||a.id.localeCompare(b.id));
    const c=revised.find(c=>c.id===lead.id)||{direction:0,supportingSets:0,recurring:false};
    return {kind,direction:c.direction,supportingSets:c.supportingSets,recurring:c.recurring,leadingCandidateId:revised[0]?.id||null,rank:revised.findIndex(c=>c.id===lead.id)+1,directionChanged:c.direction!==lead.direction,qualificationChanged:c.recurring!==lead.recurring,rankingBasis:'Discovery associations only, holding the question sample fixed.'};
  });
  const baseline=[...model.candidates].sort((a,b)=>b.supportingSets-a.supportingSets||b.weight-a.weight||a.id.localeCompare(b.id)),baselineRank=baseline.findIndex(c=>c.id===lead.id)+1;
  return {leadingId:lead.id,direction:lead.direction,discoveryBaselineLeadingId:baseline[0]?.id,discoveryBaselineRank:baselineRank,influentialRoundId:influential.roundId,influentialArtist,withheldReviewWorkId:workId,variants:variants.map(v=>({...v,rankChanged:v.rank!==baselineRank}))};
}
