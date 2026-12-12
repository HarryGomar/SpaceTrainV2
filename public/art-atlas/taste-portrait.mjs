import {analyzeArrangementQualities} from './arrangement-qualities.mjs';
import {linkArrangementPatterns} from './profile-arrangement-links.mjs';
import {buildContextChangeReadings} from './context-change-readings.mjs';
import {isReviewedVisualDescriptor,FEATURE_SEMANTIC_VERSION} from './visual-descriptor-semantics.mjs';
import {isSymbolismRound} from './symbolism-rounds.mjs';
import {analyzeSymbolism} from './symbolism-readings.mjs';
import {buildRefinedReadings} from './reading-patterns-v2.mjs';
import {buildLookingAppraisals} from './looking-appraisals.mjs';
import {buildContrastReadings} from './contrast-readings.mjs';
import {contextPurpose} from './profile-comparisons.mjs';
import {validAnswer,FEATURES,AXES} from './engine.mjs';
import {validScenario,validScenarioDraft,analyzeScenarios} from './scenarios.mjs';
import {MUSEUMS} from './museums.mjs';
import {buildPreferenceBasis,hasComparisonMarker} from './profile-evidence.mjs';
import {COMPARISON_PROTOCOL,COMPARISON_SCOPE,isComparisonPreferenceRound,comparisonDirection,responseGapRequired} from './comparison-protocol.mjs';
import {buildOrdinalPreferenceGraph} from './ordinal-preference-graph.mjs';
import {preferenceMeasurementKey} from './adaptive-selection.mjs';
import {APPEAL_PROTOCOL} from './appeal-scale.mjs';
import {CONTINUOUS_PROTOCOL,CONTINUOUS_SCOPE,isContinuousPreferenceRound} from './continuous-preference.mjs';
import {mainCollectionWorks} from './collection-routing.mjs';
import {isStudyEligibleArtwork} from './study-eligibility.mjs';
import {buildResponsePortrait} from './response-portrait.mjs';
import {buildFacetReadings} from './facet-readings.mjs';
import {buildClosingReadings} from './closing-readings.mjs';
import {buildTasteAxes} from './taste-axes.mjs';
import {composeFavouriteSummary,composeTasteSummary} from './profile-summary.mjs';
import {buildTastePatterns} from './taste-patterns.mjs';
import {buildTasteBoundaries} from './taste-boundaries.mjs';
import ARTWORK_ATTRIBUTE_REVIEWS from './artwork-attribute-reviews.json' with {type:'json'};
import {buildRecommendationMemory,wasPreviouslyPresented} from './recommendation-memory.mjs';
import {quizReading} from './quiz-reading.mjs';
import {answerConnections} from './answer-connections.mjs';
import {buildProfileIntelligence,appealInvestigationReadings} from './profile-intelligence.mjs';
import {buildTasteInquiry,qualifyAppealPatterns} from './taste-inquiry.mjs';

export const TASTE_PORTRAIT_VERSION=1;
export const TASTE_THRESHOLDS=Object.freeze({clearPreferenceGap:15,featureContrast:.3,minimumSets:2,minimumWorks:4,taskDirection:.12,meanDirection:.15});
const plain=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
const unique=values=>[...new Set(values)];
const mean=values=>values.length?values.reduce((sum,value)=>sum+value,0)/values.length:null;
const short=work=>work.shortTitle||work.title;
const knownFeature=(work,key)=>isReviewedVisualDescriptor(work,key)?work.features[key]:null;
const normalized=value=>typeof value==='string'?value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase():'';
const usableLabel=value=>typeof value==='string'&&value.trim()&&!/unidentified|unknown|unspecified|anonymous|workshop|circle of/i.test(value);
const ids=round=>round.works.map(work=>work.id);
const setKey=round=>JSON.stringify([...ids(round)].sort());
const pairs=round=>round.works.flatMap((a,index)=>round.works.slice(index+1).map(b=>[a,b]));
const sourceUrls=works=>unique(works.map(work=>work.sourceUrl).filter(url=>typeof url==='string'&&/^https?:\/\//.test(url)));
const contextEntry=entry=>entry.round.evidence?.family==='contextual-choice'||!!entry.round.anchorWorks?.length;
const explicitPreference=entry=>entry.round.kind==='spectrum'&&entry.round.criterion==='preference'&&entry.round.evidence?.unconditional!==false&&!entry.round.brief&&!entry.round.evidence?.brief&&!entry.round.anchorIds?.length&&!contextEntry(entry)&&(entry.round.evidence?.construct==='preference'||!entry.round.evidence&&['preferenceRank','closer','probe','lastLook'].includes(entry.round.id));
const discoveryEntry=entry=>explicitPreference(entry)&&!entry.round.evidence?.repeatOf&&!['repeat','probe','check','counterexample','heldout','holdout'].includes(entry.round.evidence?.role);
const featureLabels={abstraction:['more representational work','more abstract work'],energy:['quieter compositions','more visual activity'],complexity:['sparser compositions','denser compositions'],humanity:['less human presence','more human presence'],narrative:['less depicted action','more depicted action'],atmosphere:['less emphasis on setting','more emphasis on setting'],color:['restrained colour','more intense colour']};
const scope='The comparisons reuse a small selected catalogue. Distinct sets can share paintings, so they are not independent replications or population norms.';
function ev(entry,detail,workIds,label){return {roundId:entry.round.id,label:label||entry.round.title||'Artwork comparison',detail,workIds:unique(workIds)};}
function finding(id,module,title,text,support,{counter=[],alternatives=[],priority=8,...rest}={}){return {id:'taste-'+id,module,kind:'taste',title,text,support,counter,alternatives:[...alternatives,scope],priority,evidence:unique([...support,...counter].flatMap(item=>item.workIds)),...rest};}
function preferencePairs(entry){return pairs(entry.round).flatMap(([a,b])=>{const direction=comparisonDirection(entry.round,entry.answer,a.id,b.id);if(!direction)return [];const continuous=isContinuousPreferenceRound(entry.round);return [{entry,a:direction>0?a:b,b:direction>0?b:a,gap:isComparisonPreferenceRound(entry.round)&&!continuous?1:Math.abs(entry.answer.positions[a.id]-entry.answer.positions[b.id]),comparisonBasis:continuous?CONTINUOUS_SCOPE:isComparisonPreferenceRound(entry.round)?COMPARISON_SCOPE:'original-within-set-preference'}];});}
function pairEvidence(pair,detail='Preference'){return ev(pair.entry,isComparisonPreferenceRound(pair.entry.round)&&!isContinuousPreferenceRound(pair.entry.round)?`${detail}: ${short(pair.a)} came ahead of ${short(pair.b)} in this comparison. The line spacing is not a liking score.`:`${detail}: ${short(pair.a)} ${pair.entry.answer.positions[pair.a.id]}; ${short(pair.b)} ${pair.entry.answer.positions[pair.b.id]}.${isContinuousPreferenceRound(pair.entry.round)?` A ${pair.gap}-point personal-appeal gap.`:''}`,[pair.a.id,pair.b.id]);}
function entriesFor(works,rounds,answers){
  const counts=new Map();for(const work of works)if(typeof work?.id==='string')counts.set(work.id,(counts.get(work.id)||0)+1);
  const byId=new Map(works.filter(work=>work&&counts.get(work.id)===1&&typeof work.title==='string').map(work=>[work.id,work]));
  const roundCounts=new Map();for(const round of rounds)if(typeof round?.id==='string')roundCounts.set(round.id,(roundCounts.get(round.id)||0)+1);
  return rounds.flatMap((original,index)=>{
    if(!original||roundCounts.get(original.id)!==1||original.unavailable||!Array.isArray(original.works)||!original.works.length)return [];
    const workIds=original.works.map(work=>work?.id);if(new Set(workIds).size!==workIds.length||workIds.some(id=>!byId.has(id))||Object.hasOwn(original,'workIds')&&(!Array.isArray(original.workIds)||original.workIds.join('|')!==workIds.join('|')))return [];
    const round={...original,works:original.works.map(work=>typeof work.title==='string'?work:byId.get(work.id))},answer=answers[round.id];
    if(hasComparisonMarker(round)&&!isComparisonPreferenceRound(round)||answer?.roundId!==undefined&&answer.roundId!==round.id)return [];
    let valid=false;try{valid=round.kind==='exercise'?!!answer&&!answer.skipped&&Array.isArray(answer.workIds)&&answer.workIds.join('|')===workIds.join('|')&&answer.record?.kind===round.exerciseKind&&Array.isArray(answer.record.offeredIds)&&answer.record.offeredIds.length===workIds.length&&answer.record.offeredIds.every(id=>workIds.includes(id))&&validScenario(answer.record,round.works):validAnswer(round,answer);}catch{valid=false;}
    if(!valid)return [];
    // Reject array-like response dictionaries before downstream indexing. The
    // shared validator supplies the instrument's exact identity and range checks.
    if(round.kind==='spectrum'&&(!plain(answer.positions)||Object.keys(answer.positions).length!==workIds.length)||round.kind==='grid'&&(!AXES[round.axis]||!plain(answer.points)||Object.keys(answer.points).length!==workIds.length||round.axisDefinition&&JSON.stringify(round.axisDefinition)!==JSON.stringify(AXES[round.axis])))return [];
    return [{round,answer,index}];
  });
}
function distinctSets(entries){const seen=new Set();return entries.filter(entry=>{const key=JSON.stringify([preferenceMeasurementKey(entry.round),setKey(entry.round)]);if(seen.has(key))return false;seen.add(key);return true;});}
function featureBalance(entries,key,direction){
  const sets=entries.map(entry=>{
    const contrasts=preferencePairs(entry).flatMap(pair=>{const a=knownFeature(pair.a,key),b=knownFeature(pair.b,key);return a!==null&&b!==null&&Math.abs(a-b)>=TASTE_THRESHOLDS.featureContrast?[{...pair,difference:(a-b)*direction}]:[];});
    const value=mean(contrasts.map(pair=>pair.difference)),supportingPairs=contrasts.filter(pair=>pair.difference>0).length,opposingPairs=contrasts.filter(pair=>pair.difference<0).length;
    return {roundId:entry.round.id,workIds:ids(entry.round),selectedForFeature:entry.round.evidence?.contrastKey||entry.round.evidence?.adaptiveSelection?.provisionalHypothesis?.feature||null,status:value===null?'unassessed':value>=TASTE_THRESHOLDS.taskDirection?'supporting':value<=-TASTE_THRESHOLDS.taskDirection?'opposing':'mixed',supportingPairs,opposingPairs};
  });
  return {availableSets:sets.length,eligibleSets:sets.filter(set=>set.status!=='unassessed').length,supportingSets:sets.filter(set=>set.status==='supporting').length,opposingSets:sets.filter(set=>set.status==='opposing').length,mixedSets:sets.filter(set=>set.status==='mixed').length,setsWithOpposingPairs:sets.filter(set=>set.opposingPairs).length,supportingPairObservations:sets.reduce((sum,set)=>sum+set.supportingPairs,0),opposingPairObservations:sets.reduce((sum,set)=>sum+set.opposingPairs,0),sets};
}
function associations(discovery,allPreference,preferenceBasis){
  const candidates=FEATURES.flatMap(key=>{
    const tasks=discovery.flatMap(entry=>{const comparisons=preferencePairs(entry).flatMap(pair=>{const a=knownFeature(pair.a,key),b=knownFeature(pair.b,key);return a!==null&&b!==null&&Math.abs(a-b)>=TASTE_THRESHOLDS.featureContrast?[{...pair,difference:a-b}]:[];});return comparisons.length?[{entry,comparisons,value:mean(comparisons.map(pair=>pair.difference))}]:[];});
    if(tasks.length<2)return [];
    const value=mean(tasks.map(task=>task.value)),direction=Math.sign(value),support=tasks.filter(task=>task.value*direction>=TASTE_THRESHOLDS.taskDirection);
    if(Math.abs(value)<TASTE_THRESHOLDS.meanDirection||support.length<2)return [];
    const usedWorks=new Set(),representatives=support.map(task=>{const novel=pair=>[pair.a.id,pair.b.id].filter(id=>!usedWorks.has(id)).length,pair=task.comparisons.filter(pair=>pair.difference*direction>=TASTE_THRESHOLDS.featureContrast).sort((a,b)=>novel(b)-novel(a)||b.difference*direction-a.difference*direction||b.gap-a.gap)[0];usedWorks.add(pair.a.id);usedWorks.add(pair.b.id);return pair;});
    if(usedWorks.size<TASTE_THRESHOLDS.minimumWorks)return [];
    const counter=allPreference.flatMap(preferencePairs).filter(pair=>{const a=knownFeature(pair.a,key),b=knownFeature(pair.b,key);return a!==null&&b!==null&&(a-b)*direction<=-TASTE_THRESHOLDS.featureContrast;}).sort((a,b)=>b.gap-a.gap);
    return [{key,direction,value,support:representatives,counter,taskCount:tasks.length,label:featureLabels[key][direction>0?1:0]}];
  }).sort((a,b)=>b.support.length-a.support.length||Math.abs(b.value)-Math.abs(a.value)||FEATURES.indexOf(a.key)-FEATURES.indexOf(b.key));
  if(!candidates.length)return [];
  const discoveryIds=new Set(discovery.map(entry=>entry.round.id)),additional=allPreference.filter(entry=>!discoveryIds.has(entry.round.id)&&!entry.round.evidence?.repeatOf&&entry.round.evidence?.role!=='repeat');
  const sourceRole=entry=>discoveryIds.has(entry.round.id)?'initial comparison':entry.round.evidence?.repeatOf||entry.round.evidence?.role==='repeat'?'repeated comparison':'later comparison';
  const asEvidence=(pair,detail)=>({...pairEvidence(pair,detail),sourceRole:sourceRole(pair.entry),selectedForFeature:pair.entry.round.evidence?.contrastKey||pair.entry.round.evidence?.adaptiveSelection?.provisionalHypothesis?.feature||null});
  const results=candidates.map(candidate=>{
    const discoveryBalance=featureBalance(discovery,candidate.key,candidate.direction),additionalBalance=featureBalance(additional,candidate.key,candidate.direction),repeatBalance=featureBalance(allPreference.filter(entry=>entry.round.evidence?.repeatOf||entry.round.evidence?.role==='repeat'),candidate.key,candidate.direction);
    const positive=preferenceBasis?.seeds||[],toward=positive.filter(seed=>{const value=knownFeature(seed.work,candidate.key);return value!==null&&(candidate.direction>0?value>=.7:value<=.3);}),away=positive.filter(seed=>{const value=knownFeature(seed.work,candidate.key);return value!==null&&(candidate.direction>0?value<=.3:value>=.7);});
    const positiveEvidenceBalance={positiveWorkCount:positive.length,towardWorkIds:toward.map(seed=>seed.work.id),oppositeWorkIds:away.map(seed=>seed.work.id),spansBothEnds:toward.length>=2&&away.length>=2};
    const patternStatus=positiveEvidenceBalance.spansBothEnds?'range-limited':discoveryBalance.setsWithOpposingPairs*2>=discoveryBalance.eligibleSets||discoveryBalance.opposingSets>=discoveryBalance.supportingSets||additionalBalance.opposingSets>additionalBalance.supportingSets?'mixed-candidate':'candidate';
    const coexplaining=candidates.filter(other=>other!==candidate&&other.support.some(pair=>candidate.support.some(source=>pair.entry.round.id===source.entry.round.id&&pair.a.id===source.a.id&&pair.b.id===source.b.id))).map(other=>other.label);
    const title=patternStatus==='range-limited'?`Local comparisons lean toward ${candidate.label}; positive choices span both ends.`:patternStatus==='mixed-candidate'?`Mixed choices around ${candidate.label}.`:`A recurring comparison toward ${candidate.label}.`;
    const text=`${discoveryBalance.supportingSets} of ${discoveryBalance.eligibleSets} eligible initial sets leaned this way overall; ${discoveryBalance.opposingSets} leaned against it and ${discoveryBalance.mixedSets} were mixed. ${discoveryBalance.setsWithOpposingPairs} contained at least one opposing pair.${additionalBalance.opposingSets?` Opposing later comparisons: ${additionalBalance.opposingSets}.`:''}${positiveEvidenceBalance.spansBothEnds?' Your positive overall choices include at least two works at each end, so this does not summarize all the paintings you like.':''}`;
    return {...candidate,finding:finding('pattern-'+candidate.key,'patterns',title,text,candidate.support.map(pair=>asEvidence(pair,'Preference in this set')),{feature:candidate.key,direction:candidate.direction,supportedSetCount:candidate.support.length,discoveryBalance,additionalBalance,repeatBalance,positiveEvidenceBalance,patternStatus,coexplaining,counter:candidate.counter.map(pair=>asEvidence(pair,'A choice against this description')),priority:patternStatus==='range-limited'?3:patternStatus==='mixed-candidate'?6:9,alternatives:['Artwork features are editorial annotations. They describe the images, not what caused your choice.',...(coexplaining.length?['The same choices also align with '+coexplaining.slice(0,3).join(', ')+'. These explanations have not been separated experimentally.']:[]),'Each set contributes one summary. A supportive overall set can still contain opposing pairs. Repeats do not supply new discovery sets.','Later comparisons can be selected for another feature. Opposing choices here are descriptive counterexamples, not registered tests of this feature.','Legacy placements provide within-set orders only; their positions are never ranked across artwork sets as overall liking.']})};
  }).sort((a,b)=>b.finding.priority-a.finding.priority||(b.finding.discoveryBalance.supportingSets-b.finding.discoveryBalance.opposingSets)-(a.finding.discoveryBalance.supportingSets-a.finding.discoveryBalance.opposingSets)||b.support.length-a.support.length);
  const shown=new Set();for(const result of results){const signature=JSON.stringify(result.support.map(pair=>[pair.entry.round.id,pair.a.id,pair.b.id]).sort());result.display=!shown.has(signature);shown.add(signature);}
  return results;
}
function relatedEntries(discovery,entries,construct){return discovery.flatMap(preference=>{const other=entries.find(entry=>entry.round.evidence?.construct===construct&&setKey(entry.round)===setKey(preference.round)&&entry.round.kind==='spectrum'&&entry.round.criterion==='interest');return other?[{preference,other}]:[];});}
function curiosityReading(discovery,entries){
  const contrasts=relatedEntries(discovery,entries,'curiosity').flatMap(({preference,other})=>{const reversed=preferencePairs(preference).filter(pair=>other.answer.positions[pair.b.id]-other.answer.positions[pair.a.id]>=15).sort((a,b)=>(other.answer.positions[b.b.id]-other.answer.positions[b.a.id])-(other.answer.positions[a.b.id]-other.answer.positions[a.a.id]));return reversed.length?[{...reversed[0],other}]:[];});
  if(!contrasts.length)return null;
  return finding('curiosity','curiosity','Curiosity followed a different order.',contrasts.length>1?`In ${contrasts.length} matched artwork sets, a lower preference still received greater curiosity.`:`You preferred ${short(contrasts[0].a)}, while ${short(contrasts[0].b)} made you more curious.`,contrasts.slice(0,2).flatMap(pair=>[pairEvidence(pair),ev(pair.other,`Curiosity: ${short(pair.a)} ${pair.other.answer.positions[pair.a.id]}; ${short(pair.b)} ${pair.other.answer.positions[pair.b.id]}.`,[pair.a.id,pair.b.id])]),{priority:11,contrastingSetCount:contrasts.length,comparisons:contrasts.slice(0,2).map(pair=>({workIds:[pair.a.id,pair.b.id],preferenceRoundId:pair.entry.round.id,curiosityRoundId:pair.other.round.id,preference:[pair.entry.answer.positions[pair.a.id],pair.entry.answer.positions[pair.b.id]],curiosity:[pair.other.answer.positions[pair.a.id],pair.other.answer.positions[pair.b.id]]})),alternatives:['Curiosity is a separately reported response. It is not added to unconditional preference.','A reversal connects these two questions. It does not explain the cause or establish a stable trait.']});
}
function meaningReading(discovery,entries){
  const contrasts=discovery.flatMap(preference=>{
    const meaning=entries.find(entry=>entry.index>preference.index&&entry.round.kind==='grid'&&entry.round.axis==='meaning'&&entry.round.evidence?.construct==='meaning'&&setKey(entry.round)===setKey(preference.round));if(!meaning)return [];
    const reversed=preferencePairs(preference).map(pair=>({...pair,meaning,meaningGap:meaning.answer.points[pair.b.id][0]-meaning.answer.points[pair.a.id][0],interpretationGap:meaning.answer.points[pair.b.id][1]-meaning.answer.points[pair.a.id][1]})).filter(pair=>pair.meaningGap>=20||pair.interpretationGap>=20).sort((a,b)=>Math.max(b.meaningGap,b.interpretationGap)-Math.max(a.meaningGap,a.interpretationGap));return reversed.length?[reversed[0]]:[];
  });
  if(!contrasts.length)return null;const pair=contrasts[0],meaningPhrase=pair.meaningGap>=20?'suggested more meaning':'prompted greater interest in interpretation';
  return finding('meaning','meaning','Meaning and preference can part ways.',`You preferred ${short(pair.a)}. ${short(pair.b)} ${meaningPhrase}${pair.meaningGap>=20&&pair.interpretationGap>=20?' and prompted greater interest in interpretation':''}.`,contrasts.slice(0,2).flatMap(pair=>[pairEvidence(pair),ev(pair.meaning,pair.meaning.round.works.filter(work=>[pair.a.id,pair.b.id].includes(work.id)).map(work=>`${short(work)}: suggested meaning ${pair.meaning.answer.points[work.id][0]}, interest in interpretation ${pair.meaning.answer.points[work.id][1]}`).join('; ')+'.',[pair.a.id,pair.b.id])]),{priority:11,comparisons:[{workIds:[pair.a.id,pair.b.id],preferenceRoundId:pair.entry.round.id,meaningRoundId:pair.meaning.round.id,measures:[{key:'preference',label:'Preference',values:[pair.entry.answer.positions[pair.a.id],pair.entry.answer.positions[pair.b.id]]},{key:'meaning',label:'Suggested meaning',values:[pair.meaning.answer.points[pair.a.id][0],pair.meaning.answer.points[pair.b.id][0]]},{key:'interpretation',label:'Wish to interpret',values:[pair.meaning.answer.points[pair.a.id][1],pair.meaning.answer.points[pair.b.id][1]]}]}],alternatives:['Suggested meaning and interest in interpretation are your reported responses to these exact paintings. Neither tests the correctness of an interpretation.','The meaning map is a different instrument from the understanding/connection map. Its coordinates are not substituted for one another.','This connects a clear local preference with a separately reported appraisal. It does not show that symbolism caused a preference or establish tolerance for ambiguity.']});
}
function contextRatings(entries){return entries.filter(entry=>entry.round.kind==='context'&&!isSymbolismRound(entry.round)&&entry.round.contextMode==='preference-before-after-v1'&&entry.answer.storySeen===true&&[entry.answer.before,entry.answer.after].every(value=>[0,25,50,75,100].includes(value))).map(entry=>{
  const reference=entry.round.evidence?.claimRoundId,claim=entries.find(other=>other.round.id===reference&&other.index<entry.index&&other.round.kind==='statements'&&other.round.evidence?.statementTest==='contextEffect'&&other.round.evidence.contextRoundId===entry.round.id&&other.round.evidence.checkId&&other.round.evidence.checkId===entry.round.evidence.checkId&&other.round.statements?.some(statement=>statement.id==='contextEffect'&&statement.text==='Learning the story behind a painting rarely changes how much I like it.'));
  return {entry,claim,work:entry.round.works[0],before:entry.answer.before,after:entry.answer.after,change:entry.answer.after-entry.answer.before};
});}
function contextRatingReading(ratings){
  if(!ratings.length)return null;const rating=ratings.find(item=>item.claim&&item.claim.answer.claims.contextEffect>=3&&item.change!==0)||ratings.find(item=>item.change!==0)||ratings[0],exception=!!rating.claim&&rating.claim.answer.claims.contextEffect>=3&&rating.change!==0,claimText=rating.claim?.round.statements.find(statement=>statement.id==='contextEffect').text;
  const support=[...(exception?[ev(rating.claim,claimText+' Agreement: '+rating.claim.answer.claims.contextEffect+' on the 0–4 agreement scale.',[rating.work.id],'Your earlier claim')]:[]),ev(rating.entry,`${short(rating.work)}: liking ${rating.before} before the story; ${rating.after} after.`,[rating.work.id],'Before and after reading')];
  return finding('context-rating','context-note',exception?'An exception to your description.':rating.change?'Your rating changed after reading.':'Your rating stayed the same.',exception?`You agreed that a painting's story rarely changes how much you like it. For ${short(rating.work)}, your rating moved from ${rating.before} to ${rating.after}. This is one exception to that broader description.`:`For ${short(rating.work)}, you placed liking at ${rating.before} before reading and ${rating.after} after.`,support,{priority:exception?12:7,comparisons:[{workIds:[rating.work.id],contextRoundId:rating.entry.round.id,measures:[{key:'preference',label:'Before the story',values:[rating.before]},{key:'context',label:'After the story',values:[rating.after]}]}],alternatives:['These are paired five-point ratings for one painting. They are not added as another unconditional preference set.','Reading, repeated viewing, elapsed time and the earlier claim occur together. A change cannot be attributed to the story alone.','A claim about what rarely happens allows exceptions. One changed rating does not establish how often ratings change or measure honesty or self-awareness. The claim may itself influence later answers.',...(rating.entry.round.evidence?.storyPreviouslyShown?['This note appeared previously. The comparison revisits known information rather than presenting a new story.']:[])]});
}
function repeatComparisons(preferences){
  return preferences.flatMap(later=>{
    const reference=later.round.evidence?.repeatOf;if(typeof reference!=='string')return [];
    const earlier=preferences.find(entry=>entry.round.id===reference&&entry.index<later.index&&!entry.round.evidence?.repeatOf);if(!earlier||setKey(earlier.round)!==setKey(later.round)||preferenceMeasurementKey(earlier.round)!==preferenceMeasurementKey(later.round)||earlier.round.title!==later.round.title||(earlier.round.hint||'')!==(later.round.hint||'')||JSON.stringify(earlier.round.scale||null)!==JSON.stringify(later.round.scale||null))return [];
    const ordinal=isComparisonPreferenceRound(earlier.round),continuous=isContinuousPreferenceRound(earlier.round),comparisons=pairs(earlier.round).map(([a,b])=>{const before=comparisonDirection(earlier.round,earlier.answer,a.id,b.id),after=comparisonDirection(later.round,later.answer,a.id,b.id),status=before&&after?before===after?'retained':'reversed':before?ordinal?'became-tied':'became-near-tied':after?ordinal?'became-ordered':'became-clear':ordinal?'tied':'both-near-tied';return {workIds:[a.id,b.id],...(ordinal&&!continuous?{}:{earlierGap:earlier.answer.positions[a.id]-earlier.answer.positions[b.id],laterGap:later.answer.positions[a.id]-later.answer.positions[b.id]}),earlierOrder:before,laterOrder:after,status};});
    return [{originalRoundId:earlier.round.id,repeatRoundId:later.round.id,workIds:ids(earlier.round),measurementScope:preferenceMeasurementKey(earlier.round),tiePolicy:ordinal?'exact-tie':'legacy-near-tie-band',responseGapRequired:responseGapRequired(earlier.round),...(continuous?{levelChanges:earlier.round.works.map(work=>({workId:work.id,before:earlier.answer.positions[work.id],after:later.answer.positions[work.id],change:later.answer.positions[work.id]-earlier.answer.positions[work.id]})),meanLevelChange:mean(earlier.round.works.map(work=>later.answer.positions[work.id]-earlier.answer.positions[work.id]))}:{}),pairs:comparisons,support:[ev(earlier,ids(earlier.round).map(id=>id+': '+earlier.answer.positions[id]).join('; '),ids(earlier.round),'Earlier preference'),ev(later,ids(later.round).map(id=>id+': '+later.answer.positions[id]).join('; '),ids(later.round),'Repeated preference')]}];
  });
}
function continuousRepeatReading(repeats){
  const candidates=repeats.filter(repeat=>repeat.measurementScope===CONTINUOUS_PROTOCOL&&repeat.levelChanges?.length).map(repeat=>{const before=repeat.levelChanges.map(item=>item.before),after=repeat.levelChanges.map(item=>item.after);return {...repeat,earlierSpread:Math.max(...before)-Math.min(...before),laterSpread:Math.max(...after)-Math.min(...after)};}),selected=[...candidates].sort((a,b)=>Math.max(Math.abs(b.meanLevelChange),Math.abs(b.laterSpread-b.earlierSpread))-Math.max(Math.abs(a.meanLevelChange),Math.abs(a.laterSpread-a.earlierSpread))).find(repeat=>Math.abs(repeat.meanLevelChange)>=10||Math.abs(repeat.laterSpread-repeat.earlierSpread)>=15);
  if(!selected)return null;
  const retained=selected.pairs.every(pair=>pair.status==='retained'||pair.status==='tied'),shift=Math.abs(selected.meanLevelChange)>=10,compressed=selected.laterSpread<selected.earlierSpread,workIds=selected.workIds.slice(0,2),changes=Object.fromEntries(selected.levelChanges.map(item=>[item.workId,item]));
  return finding('repeat-level-spacing','repeats',retained?shift?'The same order, a different level of appeal.':compressed?'The same order, closer appeal.':'The same order, a wider separation.':'Appeal changed when the works returned.',`${retained?'The paintings kept the same order. ':''}${shift?`Their average personal appeal ${selected.meanLevelChange>0?'rose':'fell'} by ${Math.abs(selected.meanLevelChange)} points. `:''}The group’s spread changed from ${selected.earlierSpread} to ${selected.laterSpread} points. This records a changed response on return.`,selected.support,{priority:11,measurementScope:CONTINUOUS_PROTOCOL,comparisonBasis:CONTINUOUS_SCOPE,displayWorkIds:workIds,sourceRoundIds:[selected.originalRoundId,selected.repeatRoundId],levelChanges:selected.levelChanges,meanLevelChange:selected.meanLevelChange,earlierSpread:selected.earlierSpread,laterSpread:selected.laterSpread,comparisons:[{workIds,preferenceRoundId:selected.repeatRoundId,measures:[{key:'preference',label:'Earlier appeal',roundId:selected.originalRoundId,values:workIds.map(id=>changes[id].before)},{key:'appeal',label:'On return',roundId:selected.repeatRoundId,values:workIds.map(id=>changes[id].after)}]}],alternatives:['This is the same artwork group, not new independent preference evidence.','Memory, changed company elsewhere in the quiz, fatigue and a changed response state can all contribute. The repeat does not identify the cause or estimate long-term stability.']});
}
const sameIds=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&new Set(a).size===a.length&&new Set(b).size===b.length&&JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
const frozenFeature=value=>Number.isFinite(value)&&value>=0&&value<=1;
const preferenceFamilies=new Set(['individual-choice','feature-check','unconditional-preference','adaptive-preference']);
function unconditionalDefinition(round){return !round?.unavailable&&round?.kind==='spectrum'&&round.criterion==='preference'&&round.evidence?.construct==='preference'&&preferenceFamilies.has(round.evidence.family)&&round.evidence.unconditional!==false&&!round.anchorWorks?.length&&!round.anchorIds?.length;}
function pairWasUnexposed(check,rounds,answers,byId){
  const pair=ids(check.round),together=group=>pair.every(id=>group.includes(id));
  for(const round of rounds.slice(0,check.index)){
    if(round?.evidence?.stimulusVisibility==='not-shown')continue;
    if(!round||round.unavailable||!Array.isArray(round.works))return false;
    const offered=round.works.map(work=>work?.id),anchors=[...(round.anchorWorks||[]).map(work=>work?.id),...(round.anchorIds||[])];
    if([...offered,...anchors].some(id=>!byId.has(id)))return false;
    if(round.kind==='exercise'){
      const record=answers[round.id]?.record;
      if(!plain(record)||record.kind!==round.exerciseKind||!sameIds(record.offeredIds,offered))return false;
      let valid=false;try{valid=validScenarioDraft(record,[...byId.values()]);}catch{return false;}if(!valid)return false;
      const presented=record.presentedIds;if(!Array.isArray(presented)||new Set(presented).size!==presented.length||presented.some(id=>!offered.includes(id)))return false;
      if(round.exerciseKind==='curate'){
        if(!plain(record.placements))return false;const mounted=Object.keys(record.placements);
        if(mounted.some(id=>!presented.includes(id))||presented.some(id=>!mounted.includes(id)&&pair.includes(id))||together(mounted))return false;
      }else if(together(presented))return false;
      continue;
    }
    const presented=Array.isArray(round.presentedIds)?round.presentedIds:[...offered,...anchors];
    if(presented.some(id=>!byId.has(id)))return false;
    if(Array.isArray(round.exposureUnknownWorkIds)&&round.exposureUnknownWorkIds.some(id=>pair.includes(id)))return false;
    if(Array.isArray(round.coPresentedGroups)){
      if(round.coPresentedGroups.some(group=>!Array.isArray(group)||group.some(id=>!byId.has(id))||together(group)))return false;
    }else if(together(presented))return false;
  }
  return true;
}
function prospectiveComparisons(works,rounds,answers,entries){
  const byId=new Map(works.map(work=>[work.id,work])),definitionCounts=new Map();for(const round of rounds)if(typeof round?.id==='string')definitionCounts.set(round.id,(definitionCounts.get(round.id)||0)+1);
  return entries.flatMap(check=>{
    // New ordinal prospective checks have their own frozen v2 reader. The
    // historical adaptive reader retains its original spacing-weighted method.
    if(hasComparisonMarker(check.round))return [];
    const metadata=check.round.evidence,selection=metadata?.adaptiveSelection,hypothesis=selection?.provisionalHypothesis,pair=ids(check.round);
    if(pair.length!==2||!unconditionalDefinition(check.round)||metadata.repeatOf||metadata.role!=='probe'||metadata.family!=='individual-choice'||metadata.adaptivePanelRole!=='challenge'||metadata.selectionMethod!=='adaptive-panel-plan'||!plain(selection)||selection.comparisonNovel!==true||selection.holdoutUnit!=='new-comparison'||selection.artworksMayBeFamiliar!==true||!plain(hypothesis)||!FEATURES.includes(hypothesis.feature)||![1,-1].includes(hypothesis.direction)||!pair.includes(selection.provisionalPrediction))return [];
    const literal=['narrative','atmosphere'].includes(hypothesis.feature);
    if(literal&&(hypothesis.featureSemanticVersion!==FEATURE_SEMANTIC_VERSION||!plain(hypothesis.testFeatureSemanticVersions)||!sameIds(Object.keys(hypothesis.testFeatureSemanticVersions),pair)||pair.some(id=>hypothesis.testFeatureSemanticVersions[id]!==FEATURE_SEMANTIC_VERSION||!isReviewedVisualDescriptor(byId.get(id),hypothesis.feature))))return [];
    if(!plain(hypothesis.testFeatureValues)||!sameIds(Object.keys(hypothesis.testFeatureValues),pair)||pair.some(id=>!frozenFeature(hypothesis.testFeatureValues[id]))||Math.abs(hypothesis.testFeatureValues[pair[0]]-hypothesis.testFeatureValues[pair[1]])<.25)return [];
    const predicted=selection.provisionalPrediction,other=pair.find(id=>id!==predicted);
    if((hypothesis.testFeatureValues[predicted]-hypothesis.testFeatureValues[other])*hypothesis.direction<=0)return [];
    const snapshots=hypothesis.trainingEvidence;
    if(!Array.isArray(snapshots)||snapshots.length<3||snapshots.some(snapshot=>!plain(snapshot)||typeof snapshot.roundId!=='string'))return [];
    const sourceIds=snapshots.map(snapshot=>snapshot.roundId);
    if(!sameIds(sourceIds,hypothesis.trainingRoundIds)||!sameIds(sourceIds,metadata.evidenceRoundIds)||hypothesis.sourceSetCount!==snapshots.length||!Number.isInteger(hypothesis.artistCount)||hypothesis.artistCount<4)return [];
    const sources=[],signatures=new Set(),artists=new Set();
    for(const snapshot of snapshots){
      const index=rounds.findIndex(round=>round?.id===snapshot.roundId),actual=rounds[index];
      if(index<0||index>=check.index||definitionCounts.get(snapshot.roundId)!==1||!unconditionalDefinition(actual)||!Array.isArray(actual.works)||actual.works.length<2||actual.works.length>8)return [];
      if(Number.isInteger(metadata.batchIndex)&&Number.isInteger(actual.evidence?.batchIndex)&&actual.evidence.batchIndex>=metadata.batchIndex)return [];
      const workIds=actual.works.map(work=>work?.id);if(workIds.some(id=>!byId.has(id))||!sameIds(snapshot.workIds,workIds)||snapshot.workIds.join('|')!==workIds.join('|')||!plain(snapshot.positions)||!plain(snapshot.featureValues)||!sameIds(Object.keys(snapshot.featureValues),workIds)||workIds.some(id=>!frozenFeature(snapshot.featureValues[id])))return [];
      if(literal&&(!plain(snapshot.featureSemanticVersions)||!sameIds(Object.keys(snapshot.featureSemanticVersions),workIds)||workIds.some(id=>snapshot.featureSemanticVersions[id]!==FEATURE_SEMANTIC_VERSION||!isReviewedVisualDescriptor(byId.get(id),hypothesis.feature))))return [];
      const definition={...actual,works:workIds.map(id=>byId.get(id))};let valid=false;try{valid=validAnswer(definition,snapshot);}catch{return [];}if(!valid)return [];
      const signature=JSON.stringify([...workIds].sort());if(signatures.has(signature))return [];signatures.add(signature);
      for(const id of workIds){const work=byId.get(id);if(work.artistKnown!==false&&usableLabel(work.artist))artists.add(normalized(work.artist));}
      const contrasts=workIds.flatMap((a,i)=>workIds.slice(i+1).flatMap(b=>{const gap=snapshot.positions[a]-snapshot.positions[b];return Math.abs(gap)>=10?[Math.sign(gap)*(snapshot.featureValues[a]-snapshot.featureValues[b])*Math.min(1,Math.abs(gap)/50)]:[];}));
      if(!contrasts.length)return [];sources.push({round:definition,index,snapshot,value:mean(contrasts)});
    }
    if(signatures.size<3||artists.size<4)return [];
    const frozenDirection=mean(sources.map(source=>source.value)),supporting=sources.filter(source=>Math.sign(source.value)===hypothesis.direction&&Math.abs(source.value)>=.025);
    if(Math.sign(frozenDirection)!==hypothesis.direction||Math.abs(frozenDirection)<.035||supporting.length<2||!sameIds(supporting.map(source=>source.round.id),hypothesis.supportingRoundIds)||!pairWasUnexposed(check,rounds,answers,byId))return [];
    const gap=check.answer.positions[predicted]-check.answer.positions[other],status=Math.abs(gap)<15?'near-tie':gap>0?'matched':'reversed',observed=status==='near-tie'?null:gap>0?predicted:other;
    const earlierEvidence=sources.map(source=>ev(source,source.snapshot.workIds.map(id=>`${short(byId.get(id))}: preference ${source.snapshot.positions[id]}, frozen ${hypothesis.feature} ${source.snapshot.featureValues[id]}`).join('; ')+'.',source.snapshot.workIds,'Earlier source · frozen values'));
    const comparisonEvidence=ev(check,`Frozen prediction: ${short(byId.get(predicted))}. Observed preference: ${short(byId.get(predicted))} ${check.answer.positions[predicted]}; ${short(byId.get(other))} ${check.answer.positions[other]}.`,[predicted,other],'A new comparison');
    const title=status==='matched'?'The earlier explanation matched this pair.':status==='reversed'?'A new comparison went against the explanation.':'This pair left the earlier explanation open.';
    const text=`Before this question, a provisional explanation favoured ${short(byId.get(predicted))}. ${status==='matched'?'Your later clear preference followed that prediction.':status==='reversed'?`You then placed ${short(byId.get(other))} clearly ahead.`:'Your later placements were close or equal.'} This checks one new comparison; the artworks themselves may be familiar.`;
    const alternatives=['The prediction, source answers and annotation values are the snapshots captured before this question. Later answer or metadata edits do not refit the stored prediction.','At least three distinct earlier sets and four named artists support the source requirement. Their choices can still share paintings and other dependencies.','The pair was new across the available earlier presentation records. This is not an unseen-artwork test; unknown museum or imported exercise exposure suppresses the claim.','The descriptor was selected after earlier answers. Several visual properties, subjects and associations still differ. A match or reversal does not isolate a cause, establish confidence or provide an accuracy percentage.','A gap smaller than 15 points is treated as a near tie by a provisional design rule.'];
    const observation=finding('prospective-'+check.round.id,'prospective-checks',title,text,[comparisonEvidence,...earlierEvidence],{feature:hypothesis.feature,priority:status==='reversed'?11:status==='matched'?8:7,alternatives});
    return [{roundId:check.round.id,workIds:[predicted,other],feature:hypothesis.feature,direction:hypothesis.direction,predictedWorkId:predicted,observedWorkId:observed,status,gap,positions:structuredClone(check.answer.positions),testFeatureValues:structuredClone(hypothesis.testFeatureValues),trainingRoundIds:[...sourceIds],supportingRoundIds:[...hypothesis.supportingRoundIds],sourceSetCount:signatures.size,namedArtistCount:artists.size,trainingEvidence:structuredClone(snapshots),support:observation.support,alternatives:[...observation.alternatives],observation}];
  });
}
function contextComparisons(discovery,entries){return entries.filter(contextEntry).filter(entry=>entry.round.kind==='spectrum'&&entry.round.criterion==='preference').flatMap(context=>{
  const preference=discovery.find(entry=>entry.index<context.index&&setKey(entry.round)===setKey(context.round));if(!preference)return [];
  const reversals=preferencePairs(preference).filter(pair=>context.answer.positions[pair.b.id]-context.answer.positions[pair.a.id]>=15).sort((a,b)=>b.gap-a.gap);
  return [{preferenceRoundId:preference.round.id,contextRoundId:context.round.id,construct:context.round.evidence?.construct||'contextual-choice',brief:context.round.title,workIds:ids(context.round),reversals:reversals.map(pair=>({workIds:[pair.a.id,pair.b.id],preference:[preference.answer.positions[pair.a.id],preference.answer.positions[pair.b.id]],context:[context.answer.positions[pair.a.id],context.answer.positions[pair.b.id]],support:[pairEvidence(pair),ev(context,`${short(pair.a)} ${context.answer.positions[pair.a.id]}; ${short(pair.b)} ${context.answer.positions[pair.b.id]} under this brief.`,[pair.a.id,pair.b.id])]}))}];
});}
function preferredSeeds(discovery,basis){
  return basis.seeds;
}
function uniqueEvidence(items){const seen=new Set();return items.filter(item=>{const key=JSON.stringify([item.roundId,item.workIds,item.detail]);if(seen.has(key))return false;seen.add(key);return true;});}
function recommendation(id,title,reason,seeds,extra={}){const support=uniqueEvidence(seeds.flatMap(seed=>seed.support)),counter=uniqueEvidence(seeds.flatMap(seed=>seed.counter||[]));return {id,title,name:title,reason,basis:'A connection from a preferred work',support,counter,workIds:unique(seeds.map(seed=>seed.work.id)),evidence:unique([...support,...counter].flatMap(item=>item.workIds)),sourceRoundIds:unique([...support,...counter].map(item=>item.roundId)),sourceUrls:sourceUrls(seeds.map(seed=>seed.work)),positiveWorkCount:unique(seeds.filter(seed=>seed.basis==='overall-favourites'||seed.positive===true).map(seed=>seed.work.id)).length,favouriteWorkCount:seeds.filter(seed=>seed.basis==='overall-favourites').length,alternatives:['This is a discovery route based on the offered works, not a score for an artist, period or culture.'],...extra};}
function chronologicalBin(work){const range=work.analysis?.yearRange;if(!Array.isArray(range)||range.length!==2||!range.every(Number.isFinite)||range[1]<range[0]||range[1]-range[0]>50)return null;const start=Math.floor(range[0]/100)*100;if(Math.floor(range[1]/100)*100!==start)return null;return {key:String(start),label:start+'–'+(start+99),range:[start,start+99]};}
function discoveryRoutes(works,discovery,seeds,patterns,allPreference=discovery){
  const candidateWorks=mainCollectionWorks(works).filter(isStudyEligibleArtwork),artists=[],eras=[],traditions=[],paintings=[],museums=[],types=patterns.filter(pattern=>pattern.display).map(pattern=>recommendation('type-'+pattern.key,pattern.finding.patternStatus==='mixed-candidate'?'Mixed choices: '+pattern.label:pattern.label,pattern.finding.text,seeds.filter(seed=>pattern.support.some(pair=>pair.a.id===seed.work.id)),{basis:pattern.finding.patternStatus==='candidate'?'Recurring artwork annotation':'Qualified visual pattern',support:pattern.finding.support,counter:pattern.finding.counter,alternatives:pattern.finding.alternatives,feature:pattern.key,patternStatus:pattern.finding.patternStatus,discoveryBalance:pattern.finding.discoveryBalance,additionalBalance:pattern.finding.additionalBalance,repeatBalance:pattern.finding.repeatBalance,positiveEvidenceBalance:pattern.finding.positiveEvidenceBalance}));
  const groupBalance=(keyFn,key)=>{
    const eligible=allPreference.flatMap(entry=>{const contrasts=preferencePairs(entry).filter(pair=>{const a=keyFn(pair.a),b=keyFn(pair.b);return a&&b&&a.key!==b.key&&(a.key===key||b.key===key);});if(!contrasts.length)return [];return [{entry,support:contrasts.filter(pair=>keyFn(pair.a).key===key),counter:contrasts.filter(pair=>keyFn(pair.b).key===key)}];});
    return {eligibleSetCount:unique(eligible.map(item=>setKey(item.entry.round))).length,supportingSetCount:unique(eligible.filter(item=>item.support.length).map(item=>setKey(item.entry.round))).length,opposingSetCount:unique(eligible.filter(item=>item.counter.length).map(item=>setKey(item.entry.round))).length,mixedSetCount:unique(eligible.filter(item=>item.support.length&&item.counter.length).map(item=>setKey(item.entry.round))).length,support:eligible.flatMap(item=>item.support.map(pair=>pairEvidence(pair))),counter:eligible.flatMap(item=>item.counter.map(pair=>pairEvidence(pair,'An opposing comparison')))};
  };
  const rankRoutes=items=>items.sort((a,b)=>(b.favouriteWorkCount||0)-(a.favouriteWorkCount||0)||(b.positiveWorkCount||0)-(a.positiveWorkCount||0)||(b.supportingSetCount||0)-(a.supportingSetCount||0)||(a.opposingSetCount||0)-(b.opposingSetCount||0));
  const artistGroups=new Map();for(const seed of seeds)if(usableLabel(seed.work.artist)){const key=normalized(seed.work.artist);artistGroups.set(key,[...(artistGroups.get(key)||[]),seed]);}
  for(const group of artistGroups.values()){
    const name=group[0].work.artist,key=normalized(name),availableWorks=candidateWorks.filter(work=>normalized(work.artist)===key&&!group.some(seed=>seed.work.id===work.id)).map(work=>work.id),sets=unique(group.flatMap(seed=>seed.support.map(item=>item.roundId))).length,balance=groupBalance(work=>usableLabel(work.artist)?{key:normalized(work.artist)}:null,key),global=group.some(seed=>seed.basis!=='within-set-leader'),observed=unique(allPreference.flatMap(entry=>entry.round.works.filter(work=>normalized(work.artist)===key).map(work=>work.id)));
    const multiple=group.length>=2&&(sets>=2||group.every(seed=>seed.basis==='overall-favourites'));
    artists.push(recommendation('artist-'+group[0].work.id,name,multiple?`${group.length} works by ${name} supplied positive ${global?'overall choices':'local comparison leaders'}.${balance.counter.length?' Other comparisons went against this artist’s work; those are retained.':''}`:`A starting point from ${short(group[0].work)}. One preferred work cannot establish a preference for the artist's whole output.`,group,{basis:multiple?sets>=2?'Different works in different sets':'Several selected favourites':'One artwork as a starting point',availableWorkIds:availableWorks,offeredPreferenceWorkCount:observed.length,...balance,support:uniqueEvidence([...group.flatMap(seed=>seed.support),...balance.support]),counter:uniqueEvidence([...group.flatMap(seed=>seed.counter||[]),...balance.counter])}));
  }
  const groupRoutes=(keyFn,target,prefix)=>{
    const groups=new Map();for(const seed of seeds){const key=keyFn(seed.work);if(!key)continue;const group=groups.get(key.key)||{label:key.label,seeds:[]};group.seeds.push(seed);groups.set(key.key,group);}
    // A local preferred side outside the near-top seed band can still support
    // the old relative-set route, but it must meet the same two-set minimum.
    for(const entry of discovery)for(const pair of preferencePairs(entry)){const a=keyFn(pair.a),b=keyFn(pair.b);if(!a||!b||a.key===b.key)continue;const group=groups.get(a.key)||{label:a.label,seeds:[]};if(!group.seeds.some(seed=>seed.work.id===pair.a.id))group.seeds.push({work:pair.a,basis:'within-set-leader',support:[pairEvidence(pair)],counter:[]});groups.set(a.key,group);}
    for(const [key,group]of groups){
      const balance=groupBalance(keyFn,key),positive=group.seeds.filter(seed=>seed.basis!=='within-set-leader'),strongPositive=positive.length>=2&&(unique(positive.flatMap(seed=>seed.sourceRoundIds||seed.support.map(item=>item.roundId))).length>=2||positive.every(seed=>seed.basis==='overall-favourites'));
      if(group.seeds.length<2||!strongPositive&&balance.supportingSetCount<2)continue;
      const hasOpposition=balance.opposingSetCount>0,reason=strongPositive?`${positive.length} positively chosen works fall within this ${prefix==='era'?'date range':'catalogue label'}.`:`${balance.supportingSetCount} distinct sets included a clear comparison toward this ${prefix==='era'?'date range':'catalogue label'}.`;
      target.push(recommendation(prefix+'-'+key,group.label,reason+(hasOpposition?` ${balance.opposingSetCount} sets also included a clear comparison against it.`:''),strongPositive?positive:group.seeds,{basis:strongPositive?'Positive works as a discovery route':'A comparison in more than one set',...balance,support:uniqueEvidence([...(strongPositive?positive.flatMap(seed=>seed.support):[]),...balance.support]),patternStatus:balance.opposingSetCount>=balance.supportingSetCount?'mixed-route':'discovery-route',alternatives:[prefix==='era'?'Century bins are broad chronological groupings. They are not a shared style or a common cultural period.':'Movement and tradition labels come from editorial catalogue metadata and vary in breadth.',scope,'A set can contain both supporting and opposing pairs. Counts overlap and do not constitute an artist, period or culture preference score.','Dates, subjects, artists and visual features change together. The group label has not been isolated as the reason for preference.']}));
    }
  };
  groupRoutes(work=>chronologicalBin(work),eras,'era');
  groupRoutes(work=>usableLabel(work.movement)?{key:normalized(work.analysis?.movementKey||work.movement),label:work.movement}:null,traditions,'tradition');
  const seen=new Set(allPreference.flatMap(entry=>ids(entry.round)));
  for(const candidate of candidateWorks.filter(work=>!seen.has(work.id)&&sourceUrls([work]).length)){
    const matches=seeds.flatMap(seed=>{const sameArtist=usableLabel(candidate.artist)&&normalized(candidate.artist)===normalized(seed.work.artist),sameTradition=usableLabel(candidate.movement)&&normalized(candidate.analysis?.movementKey||candidate.movement)===normalized(seed.work.analysis?.movementKey||seed.work.movement),differences=FEATURES.flatMap(key=>{const a=knownFeature(candidate,key),b=knownFeature(seed.work,key);return a!==null&&b!==null?[Math.abs(a-b)]:[];}),distance=differences.length>=4?mean(differences):null;if(!sameArtist&&!sameTradition&&(distance===null||distance>.22))return [];return [{seed,sameArtist,sameTradition,distance,rank:(sameArtist?3:0)+(sameTradition?1:0)+(distance===null?0:1-distance)}];}).sort((a,b)=>b.rank-a.rank);
    const match=matches[0];if(!match)continue;
    paintings.push(recommendation('painting-'+candidate.id,short(candidate),`Compare this with ${short(match.seed.work)}${match.sameArtist?', another work by the same artist':match.sameTradition?', which shares its catalogue movement or tradition label':'; several editorial visual annotations are similar'}. You have not given this work an unconditional preference response here.`,[match.seed],{workId:candidate.id,artist:candidate.artist,date:candidate.date,sourceUrl:candidate.sourceUrl,sourceUrls:unique([...sourceUrls([candidate]),...sourceUrls([match.seed.work])]),basis:match.sameArtist?'Another work by the same artist':match.sameTradition?'Shared catalogue label':'Annotated visual connection',connectionRank:match.rank,alternatives:['This is a candidate to test, not a prediction with a calibrated probability. Shared features do not guarantee that you will prefer it.']}));
  }
  for(const museum of MUSEUMS){const related=seeds.filter(seed=>normalized(seed.work.museum)===normalized(museum.name)||museum.artists.some(artist=>normalized(artist)===normalized(seed.work.artist)));if(!related.length)continue;const held=related.filter(seed=>normalized(seed.work.museum)===normalized(museum.name));museums.push(recommendation('museum-'+museum.id,museum.name,held.length?`${short(held[0].work)} is identified with this museum in its catalogue record. ${museum.focus}`:`You preferred ${short(related[0].work)} by ${related[0].work.artist}. ${museum.fact}`,related,{museumId:museum.id,city:museum.city,country:museum.country,sourceUrl:museum.sourceUrl,visitUrl:museum.visitUrl,sourceUrls:unique([museum.sourceUrl,...(museum.additionalSource?[museum.additionalSource]:[]),...sourceUrls(related.map(seed=>seed.work))]),basis:held.length?'A selected work in the collection':'Artist represented in the collection',alternatives:['The linked institution supports the collection connection. This does not establish what is currently displayed or guarantee that the exact preferred work is available to view.','This is a small editorial museum list, not a ranking of all museums or a travel recommendation adjusted for your location.']}));}
  // Sourced new catalogue entries can name institutions outside the editorial
  // list. Use the work's own source record without inventing city or holdings.
  const institutions=new Map();for(const seed of seeds)if(usableLabel(seed.work.museum)&&sourceUrls([seed.work]).length&&!museums.some(museum=>normalized(museum.title)===normalized(seed.work.museum))){const key=normalized(seed.work.museum);institutions.set(key,[...(institutions.get(key)||[]),seed]);}
  for(const group of institutions.values()){const work=group[0].work;museums.push(recommendation('institution-'+work.id,work.museum,`${group.length===1?short(work):group.length+' positively chosen works, including '+short(work)}, ${group.length===1?'is':'are'} linked to ${work.museum}. The supplied collection record identifies ${group.length===1?'this work':'these works'} with that institution.`,group,{museumId:'institution-'+work.id,city:'',country:'',sourceUrl:work.sourceUrl,visitUrl:work.sourceUrl,basis:'A selected work linked to an institution',alternatives:['The connection uses this artwork’s sourced institution metadata. It does not establish what is currently displayed or provide a location-based travel ranking.','Artist names, dates and attribution can change; consult the linked collection record.']}));}
  for(const museum of museums){const held=seeds.filter(seed=>normalized(seed.work.museum)===normalized(museum.title));museum.heldWorkIds=held.map(seed=>seed.work.id);museum.heldPreferredWorkCount=held.length;museum.heldFavouriteWorkCount=held.filter(seed=>seed.basis==='overall-favourites').length;museum.artistConnectionWorkIds=museum.workIds.filter(id=>!museum.heldWorkIds.includes(id));museum.concentration={heldPreferredWorks:held.length,heldFavouriteWorks:museum.heldFavouriteWorkCount,artistConnectionWorks:museum.artistConnectionWorkIds.length};}
  museums.sort((a,b)=>b.heldFavouriteWorkCount-a.heldFavouriteWorkCount||b.heldPreferredWorkCount-a.heldPreferredWorkCount||b.favouriteWorkCount-a.favouriteWorkCount||b.positiveWorkCount-a.positiveWorkCount);
  paintings.sort((a,b)=>b.favouriteWorkCount-a.favouriteWorkCount||b.connectionRank-a.connectionRank);
  return {artists:rankRoutes(artists),eras:rankRoutes(eras),traditions:rankRoutes(traditions),types,paintings,museums};
}

/** All calculations are local descriptions. No population model is implied. */
export function buildTastePortrait({works=[],rounds=[],answers={},records=[],saved={},recommendationHistory=[],nextRefinement}={}){
  works=Array.isArray(works)?works:[];rounds=Array.isArray(rounds)?rounds:[];answers=plain(answers)?answers:{};records=Array.isArray(records)?records:[];saved=plain(saved)?saved:{};
  const valid=entriesFor(works,rounds,answers),preferences=valid.filter(explicitPreference),discovery=distinctSets(valid.filter(discoveryEntry)),preferenceBasis=buildPreferenceBasis(valid),scopeKeys=unique(discovery.map(entry=>preferenceMeasurementKey(entry.round))),patterns=scopeKeys.flatMap((key,index)=>associations(discovery.filter(entry=>preferenceMeasurementKey(entry.round)===key),preferences.filter(entry=>preferenceMeasurementKey(entry.round)===key),preferenceBasis).map(pattern=>({...pattern,finding:{...pattern.finding,id:pattern.finding.id+(scopeKeys.length>1?'-scope'+index:''),measurementScope:key,comparisonBasis:key===CONTINUOUS_PROTOCOL?CONTINUOUS_SCOPE:key===COMPARISON_PROTOCOL?COMPARISON_SCOPE:key===APPEAL_PROTOCOL?'within-set-overall-appeal':'legacy-within-set-comparisons'}}))),curiosity=curiosityReading(discovery,valid),meaning=meaningReading(discovery,valid),ratings=contextRatings(valid),ratingReading=contextRatingReading(ratings),repeats=repeatComparisons(preferences),contexts=contextComparisons(discovery,valid),seeds=preferredSeeds(discovery,preferenceBasis),lookingAppraisals=buildLookingAppraisals({works,rounds,answers}),symbolism=analyzeSymbolism({works,rounds,answers}),legacyResponseRounds=rounds.filter(round=>!hasComparisonMarker(round)||isContinuousPreferenceRound(round)),responsePortrait=buildResponsePortrait({works,rounds:legacyResponseRounds,answers}),facets=buildFacetReadings({works,rounds,answers}),ordinalPreferenceGraph=buildOrdinalPreferenceGraph({works,rounds,answers});
  // The older matched-map readers use a 15-point gap and a near-top band.
  // Keep their validated maps and explicit anchors, but do not recode ordinal
  // positions as high liking or spacing strength inside those legacy rules.
  const refined=buildRefinedReadings({works,rounds:legacyResponseRounds,answers}).filter(item=>!(item.id==='refined-achievement'&&responsePortrait.observations.some(observation=>observation.id==='response-making')));
  const closingRefinement=buildClosingReadings({works,rounds,answers}),observations=[...patterns.filter(pattern=>pattern.display).map(pattern=>pattern.finding),...facets.observations,...responsePortrait.observations,...refined,...buildContrastReadings({works,rounds,answers}),...lookingAppraisals.observations,...symbolism.observations,...closingRefinement.observations];
  if(curiosity)observations.push(curiosity);
  if(meaning)observations.push(meaning);
  if(ratingReading)observations.push(ratingReading);
  const reportedContextChanges=buildContextChangeReadings({works,rounds,answers});observations.push(...reportedContextChanges.observations);
  const prospectiveChecks=prospectiveComparisons(works,rounds,answers,valid);observations.push(...prospectiveChecks.map(check=>check.observation));
  const emptyCounts=()=>({retained:0,reversed:0,bothNearTied:0,becameNearTied:0,becameClear:0,exactTied:0,becameTied:0,becameOrdered:0}),counts=emptyCounts(),statusKeys={'retained':'retained','reversed':'reversed','both-near-tied':'bothNearTied','became-near-tied':'becameNearTied','became-clear':'becameClear','tied':'exactTied','became-tied':'becameTied','became-ordered':'becameOrdered'},repeatScopes=new Map();
  for(const repeat of repeats){const group=repeatScopes.get(repeat.measurementScope)||{measurementScope:repeat.measurementScope,tiePolicy:repeat.tiePolicy,repeatedSets:0,...emptyCounts(),sourceRoundIds:[]};group.repeatedSets++;group.sourceRoundIds.push(repeat.originalRoundId,repeat.repeatRoundId);for(const pair of repeat.pairs){counts[statusKeys[pair.status]]++;group[statusKeys[pair.status]]++;}repeatScopes.set(repeat.measurementScope,group);}
  const tiePolicies=unique(repeats.map(repeat=>repeat.tiePolicy)),tiePolicy=tiePolicies.length===1?tiePolicies[0]:tiePolicies.length?'mixed-original-instruments':null,ordinalOnly=tiePolicy==='exact-tie',tieCount=counts.exactTied+counts.becameTied+counts.becameOrdered,nearCount=counts.bothNearTied+counts.becameNearTied+counts.becameClear;
  if(repeats.length)observations.push(finding('repeat','repeats','What held when the same works returned.',`${repeats.length} set${repeats.length===1?' was':'s were'} repeated under the same preference question. ${counts.retained} pair orders stayed in the same direction; ${counts.reversed} reversed.${tieCount?` ${tieCount} involved an exact tie in at least one response.`:''}${nearCount?` ${nearCount} involved the original instrument's near-tie band.`:''}`,repeats.slice(0,2).flatMap(repeat=>repeat.support),{priority:9,tiePolicy,alternatives:['Pairs inside one set are dependent. These counts do not form a general consistency percentage.',...(ordinalOnly?['The comparison protocol interprets order and exact ties only. A larger spacing does not mean a stronger preference.']:tiePolicy==='mixed-original-instruments'?['The original protocols are reported separately: new comparisons use exact ties; older responses retain their captured 15-point reporting band.']:['The historical near-tie band is a prototype design threshold: a difference smaller than 15 points on its original input scale.']),'These are within-session repeats. Memory, presentation order, fatigue and time can contribute; long-term stability is unmeasured.']}));
  const magnitudeRepeat=continuousRepeatReading(repeats);if(magnitudeRepeat)observations.push(magnitudeRepeat);
  const changedContexts=contexts.filter(context=>context.reversals.length);if(changedContexts.length){const selected=changedContexts.slice(0,2);observations.push(finding('context','context',contextPurpose(selected[0].brief)?`A different choice for ${contextPurpose(selected[0].brief)}.`:`A different choice under “${selected[0].brief}”.`,`${short(works.find(work=>work.id===selected[0].reversals[0].workIds[1]))} moved ahead under “${selected[0].brief}”, despite the earlier preference order.`,selected.flatMap(context=>context.reversals[0].support),{priority:10,brief:selected[0].brief,contextWorkLabel:short(works.find(work=>work.id===selected[0].reversals[0].workIds[1])),preferredWorkId:selected[0].reversals[0].workIds[0],contextWorkId:selected[0].reversals[0].workIds[1],comparisons:[{workIds:selected[0].reversals[0].workIds,measures:[{key:'preference',label:'Earlier preference',values:selected[0].reversals[0].preference},{key:'context',label:selected[0].brief,values:selected[0].reversals[0].context}]}],alternatives:['The comparison changes the purpose of choosing. It is not a repeat of unconditional preference.','Offered company, repetition and the explicit prompt can all contribute. The difference does not establish inconsistency or reveal a hidden cause.']}));}
  const exceptions=patterns.flatMap(pattern=>pattern.counter.length?[{feature:pattern.key,pair:pattern.counter[0],pattern}]:[]);if(exceptions.length){const {pair,pattern}=exceptions[0];observations.push(finding('exception','exceptions','A choice that breaks this pattern.',`${short(pair.a)} came ahead of ${short(pair.b)}, crossing the broader tendency toward ${pattern.label}. The exception belongs in the profile alongside the pattern.`,[pairEvidence(pair)],{counter:pattern.finding.support.slice(0,2),feature:pattern.key,priority:10,alternatives:['Unexpected here means different from your other recorded choices. No comparison with other people, rarity claim or population percentile is available.','Other artwork features, subject matter or personal associations may explain the exception. A follow-up comparison is needed to distinguish them.']}));}
  const known=new Set(works.map(work=>work?.id)),lookIds=Object.keys(saved).filter(id=>known.has(id)&&saved[id]?.look===true),studyIds=Object.keys(saved).filter(id=>known.has(id)&&saved[id]?.study===true),seenPreference=new Set(preferences.flatMap(entry=>ids(entry.round))),validRecords=records.filter(record=>{try{return validScenario(record,works);}catch{return false;}}),recommendations=discoveryRoutes(works,discovery,seeds,patterns,preferences);
  const nextSteps=[];
  if(discovery.length<2)nextSteps.push({id:'more-preference',title:'Compare another set',reason:'A recurring preference description needs more than one distinct set.',workIds:works.filter(work=>!seenPreference.has(work.id)).slice(0,4).map(work=>work.id),roundIds:[]});
  if(!repeats.length&&discovery.length)nextSteps.push({id:'repeat-preference',title:'Return to the same works',reason:scopeKeys.every(key=>[COMPARISON_PROTOCOL,CONTINUOUS_PROTOCOL].includes(key))?'A repeat with the same question can distinguish retained orders, reversals and exact ties.':scopeKeys.some(key=>[COMPARISON_PROTOCOL,CONTINUOUS_PROTOCOL].includes(key))?'A repeat can compare retained orders, reversals and ties under each original scale.':'A repeat with the same question can distinguish retained orders, reversals and near ties.',workIds:ids(discovery[0].round),roundIds:[discovery[0].round.id]});
  if(discovery.length)nextSteps.push({id:'compare-making',title:'Compare taste and admiration',reason:observations.some(item=>item.module==='making-and-taste')?'Different subjects and styles can test whether the same separation appears again.':'Judge personal appeal and admiration of making separately on another artwork set.',workIds:ids(discovery[0].round),roundIds:[discovery[0].round.id]});
  if(exceptions.length)nextSteps.push({id:'test-exception',title:'Compare around the exception',reason:'Use new alternatives that vary the candidate feature while keeping subject and other features as similar as practical.',workIds:[exceptions[0].pair.a.id,exceptions[0].pair.b.id],roundIds:[exceptions[0].pair.entry.round.id]});
  const unavailable=[];
  if(!patterns.length)unavailable.push({module:'patterns',reason:'No annotated feature meets the minimum contrast and recurring-set requirements.'});
  if(!repeats.length)unavailable.push({module:'consistency',reason:'No valid explicit repeat of the same preference instrument and artwork set is available.'});
  if(!recommendations.eras.length)unavailable.push({module:'eras',reason:'Date-range contrasts do not recur across two distinct sets and works. Unknown dates remain unknown.'});
  if(!recommendations.traditions.length)unavailable.push({module:'traditions',reason:'A catalogue movement or tradition label has not led contrasting choices in two distinct sets.'});
  if(!recommendations.paintings.length)unavailable.push({module:'new-paintings',reason:'No unrated sourced work in this catalogue has a supported direct or annotated connection.'});
  unavailable.push({module:'population-rarity',reason:'No representative comparison population is available. Personal exceptions replace rarity, weirdness and percentile claims.'},{module:'causal-motives',reason:'Choices, reported feelings and editorial descriptors can be connected descriptively; they do not identify an unconscious or causal motive.'},{module:'long-term-stability',reason:'A later-session repeat with preserved question and artwork identities is needed.'});
  let curatorialObservations=[];try{curatorialObservations=analyzeScenarios(works,validRecords).findings.filter(item=>item.evidence?.every(id=>known.has(id))).sort((a,b)=>(b.priority||0)-(a.priority||0));}catch{/* The portrait remains available if a separate curatorial module cannot be read. */}
  const arrangementQualities=analyzeArrangementQualities({works,records:validRecords,annotationReviews:ARTWORK_ATTRIBUTE_REVIEWS});curatorialObservations.push(...arrangementQualities.findings);curatorialObservations.sort((a,b)=>(b.priority||0)-(a.priority||0));
  const themes=[...facets.themes,...responsePortrait.themes].sort((a,b)=>(b.favouriteWorkCount||0)-(a.favouriteWorkCount||0)||b.priority-a.priority),leadingThemes=themes.slice(0,2),orderedObservations=observations.sort((a,b)=>b.priority-a.priority),summaryFinding=leadingThemes.length?orderedObservations.find(item=>item.id===leadingThemes[0].findingIds[0]):orderedObservations.find(item=>item.module!=='exceptions')||curatorialObservations[0];
  const summaryBasis=!leadingThemes.length?'observed-comparisons':preferenceBasis.absoluteScaleAvailable||preferenceBasis.favourites.length?'qualified-positive-patterns':leadingThemes.some(theme=>['exact-set-local-choices','matched-preference'].includes(theme.basis))?'qualified-local-comparisons':'qualified-response-patterns';
  const axesProfile=buildTasteAxes({works,rounds,answers}),tastePatterns=buildTastePatterns({works,rounds,answers,annotationReviews:ARTWORK_ATTRIBUTE_REVIEWS,recommendationHistory}),tasteBoundaries=buildTasteBoundaries({works,rounds,answers,annotationReviews:ARTWORK_ATTRIBUTE_REVIEWS});
  const inquiryState=buildTasteInquiry({works,rounds,answers,includeSignature:true,responseMaps:responsePortrait.reportedGridMaps,annotationReviews:ARTWORK_ATTRIBUTE_REVIEWS});
  tastePatterns.patterns=qualifyAppealPatterns(tastePatterns.patterns,inquiryState);
  for(const field of ['patterns','candidates','associations'])tastePatterns.continuous[field]=qualifyAppealPatterns(tastePatterns.continuous[field],inquiryState);
  if(tastePatterns.readingSummary&&!tastePatterns.readingSummary.patternIds.every(id=>tastePatterns.patterns.some(p=>p.id===id&&p.summaryEligible)))tastePatterns.readingSummary=null;
  const summaryAxes=inquiryState.discoverySets?{...axesProfile,axes:axesProfile.axes.map(axis=>({...axis,summaryEligible:false}))}:axesProfile;
  const profileSummary=composeTasteSummary({works,tastePatterns:{...tastePatterns,patterns:linkArrangementPatterns(tastePatterns.patterns,arrangementQualities.findings)},tasteBoundaries,reportedContextChanges,axesProfile:summaryAxes,themes:leadingThemes,observations:orderedObservations,legacyBasis:summaryBasis});
  tastePatterns.patterns=linkArrangementPatterns(tastePatterns.patterns,arrangementQualities.findings);
  const investigations=appealInvestigationReadings(tastePatterns.investigations,works);
  const local=investigations.filter(item=>item.priority===16).sort((a,b)=>Number(b.status==='provisional')-Number(a.status==='provisional')||Number(b.declaredAnchor)-Number(a.declaredAnchor)||b.responseGap-a.responseGap)[0];
  if(local&&profileSummary.basis==='insufficient-recurring-patterns'){
    Object.assign(profileSummary,{title:'Where your choices lead',text:local.text,workIds:local.displayWorkIds,findingIds:[local.id],basis:'local-appeal-investigation'});
  }else if(local&&profileSummary.basis==='reviewed-quality-patterns'){
    profileSummary.text+=' '+local.text;
    profileSummary.findingIds.push(local.id);
  }
  observations.push(...investigations);
  observations.push(...axesProfile.responseProfile.observations);orderedObservations.sort((a,b)=>b.priority-a.priority);
  const recommendationMemory=buildRecommendationMemory(recommendationHistory);
  recommendations.paintings=recommendations.paintings.filter(route=>!wasPreviouslyPresented(works.find(work=>work.id===route.workId),recommendationMemory));
  for(const route of recommendations.artists)route.availableWorkIds=(route.availableWorkIds||[]).filter(id=>!wasPreviouslyPresented(works.find(work=>work.id===id),recommendationMemory));
  const heroes=preferenceBasis.heroSeeds;
  const portrait={
    version:TASTE_PORTRAIT_VERSION,
    observations:orderedObservations,
    heroWorks:heroes.slice(0,5).map(seed=>({workId:seed.work.id,support:seed.support,counter:seed.counter||[],basis:seed.basis,score:seed.score??null,sourceRoundIds:seed.sourceRoundIds||unique(seed.support.map(item=>item.roundId)),positive:seed.positive??null})),
    preferenceEvidence:{basis:preferenceBasis.basis,absoluteScaleAvailable:preferenceBasis.absoluteScaleAvailable,sourceRoundIds:preferenceBasis.sourceRoundIds,overallRoundIds:preferenceBasis.overallRoundIds,favouriteRoundIds:preferenceBasis.favouriteRoundIds,dislikeRoundIds:preferenceBasis.dislikeRoundIds,explicitFavourites:preferenceBasis.favourites.map(item=>({workId:item.workId,sourceRoundIds:item.sourceRoundIds,support:item.support,counter:item.counter})),explicitDislikes:preferenceBasis.dislikes.map(item=>({workId:item.workId,sourceRoundIds:item.sourceRoundIds,support:item.support,counter:item.counter})),favouriteDeclarations:preferenceBasis.favouriteDeclarations.map(item=>({workId:item.workId,sourceRoundIds:item.sourceRoundIds,support:item.support,counter:item.counter})),dislikeDeclarations:preferenceBasis.dislikeDeclarations.map(item=>({workId:item.workId,sourceRoundIds:item.sourceRoundIds,support:item.support,counter:item.counter})),anchorHistory:preferenceBasis.anchorHistory,negativeEvidence:preferenceBasis.negativeSeeds.map(item=>({workId:item.workId,basis:item.basis,score:item.score,sourceRoundIds:item.sourceRoundIds,support:item.support,counter:item.counter})),negativeWorkIds:preferenceBasis.negativeWorkIds,conflictingAnchorWorkIds:preferenceBasis.conflictingAnchorWorkIds,overallRatings:preferenceBasis.ratings.map(item=>({workId:item.work.id,score:item.score,basis:item.basis,measurementScope:item.measurementScope,positive:item.positive,negative:item.negative,sourceRoundIds:item.sourceRoundIds,history:item.history})),continuousRoundIds:preferenceBasis.continuousRoundIds,continuousNeutral:preferenceBasis.continuousNeutral,positiveBand:preferenceBasis.positiveBand,lowBand:preferenceBasis.lowBand,limits:preferenceBasis.limits},
    responseSpacing:axesProfile.responseProfile,patternCandidates:patterns.map(pattern=>({...pattern.finding,display:pattern.display})),themes,axesProfile,tastePatterns,tasteBoundaries,profileSummary,reportedGridMaps:responsePortrait.reportedGridMaps,responsePortrait,facets,closingRefinement,ordinalPreferenceGraph,
    coverage:{validRounds:valid.length,preferenceTasks:preferences.length,distinctPreferenceSets:discovery.length,uniquePreferenceWorks:seenPreference.size,uniquePreferredWorks:seeds.length,repeatedSets:repeats.length,contextualTasks:contexts.length,curatorialRecords:validRecords.length,curiosityTasks:valid.filter(entry=>entry.round.kind==='spectrum'&&entry.round.criterion==='interest').length,meaningTasks:valid.filter(entry=>entry.round.kind==='grid'&&entry.round.axis==='meaning').length,contextRatingTasks:ratings.length,reportedContextChangeTasks:reportedContextChanges.coverage.validResponses,symbolismTasks:symbolism.summary.responseCount,recognitionTasks:valid.filter(entry=>entry.round.kind==='match').length,lookingAppraisalTasks:lookingAppraisals.coverage.validResponses,catalogueWorks:works.length,scope},
    discovery:recommendations,
    consistency:{comparisons:repeats,repeatedSets:repeats.length,...counts,tiePolicy,byMeasurementScope:[...repeatScopes.values()].map(group=>({...group,sourceRoundIds:unique(group.sourceRoundIds)})),clearGap:ordinalOnly?1:tiePolicy==='mixed-original-instruments'?null:TASTE_THRESHOLDS.clearPreferenceGap,contextualDifferences:contexts,limits:['Counts refer to the exact repeated sets and their original instruments, not an independent sample of pairs or a personality measure.']},
    contextRatings:ratings.map(rating=>({roundId:rating.entry.round.id,workId:rating.work.id,before:rating.before,after:rating.after,change:rating.change,claimRoundId:rating.claim?.round.id||null})),
    prospectiveChecks,
    lookingAppraisals,reportedContextChanges,
    symbolism,
    collection:{lookIds,studyIds,overlapIds:lookIds.filter(id=>studyIds.includes(id)),unratedSavedIds:unique([...lookIds,...studyIds]).filter(id=>!seenPreference.has(id)),limits:['Collection saves record intentions for looking and study. They are not added as unconditional preference answers.']},
    curatorialObservations,arrangementQualities,nextSteps:nextSteps.slice(0,4),unavailable,
    method:'A local descriptive portrait of validated answers and sourced catalogue links. Thresholds are provisional design rules; no population model, personality type, causal explanation or calibrated preference probability is claimed.'
  };
  portrait.intelligence=buildProfileIntelligence({works,rounds,answers,tastePatterns,responsePortrait,reportedContextChanges,preferenceEvidence:portrait.preferenceEvidence,arrangementQualities,saved,records:validRecords,existingObservations:portrait.observations,nextRefinement,inquiryState});
  portrait.observations.push(...portrait.intelligence.observations);
  const inquiryThread=portrait.intelligence.observations.find(o=>o.module==='conditional-appeal');
  const summaryBasisBeforeInquiry=portrait.profileSummary.basis;
  if(inquiryThread&&portrait.intelligence.inquiry.discoverySets>=3&&summaryBasisBeforeInquiry!=='explicit-choice-contrast'
    &&(summaryBasisBeforeInquiry!=='direct-context-reports'||inquiryThread.contextComparisons)){
    // Recurrence alone remains an early reading until an advance prediction
    // transfers to different artists. A failed check keeps its local examples.
    portrait.profileSummary={title:inquiryThread.headline,text:inquiryThread.text,findingIds:[inquiryThread.id],workIds:inquiryThread.displayWorkIds,basis:inquiryThread.summaryEligible?'prospectively-tested-appeal':inquiryThread.recurring?'recurring-observed-appeal':'local-conditional-appeal',threads:portrait.intelligence.observations.filter(o=>o.module==='conditional-appeal').slice(0,2)};
  }
  const directReading=portrait.observations.filter(o=>['making-and-taste','attention-and-appeal','connection-and-understanding','tension-and-return'].includes(o.module)&&o.support?.length&&(o.status==='supported'||o.supportingWorkCount>=3&&o.supportingSetCount>=2)).sort((a,b)=>(b.supportingWorkCount||0)-(a.supportingWorkCount||0))[0];
  if(directReading&&(!inquiryThread?.recurring)&&!['explicit-choice-contrast'].includes(portrait.profileSummary.basis)){
    portrait.profileSummary={title:directReading.title,text:directReading.text,findingIds:[directReading.id],workIds:directReading.displayWorkIds||directReading.evidence||[],basis:'direct-response-reading',threads:[{id:directReading.id,title:directReading.title,workIds:directReading.displayWorkIds||[]}]};
  }
  if(portrait.profileSummary.basis==='insufficient-recurring-patterns'&&portrait.intelligence.appealSpacing.length>=3){
    const spacing=portrait.intelligence.appealSpacing,flat=spacing.filter(s=>s.range<=10).length>=spacing.length*.75,levels=spacing.flatMap(s=>s.values.map(v=>v.value));
    if(flat)portrait.profileSummary={title:levels.every(v=>v>=65)?'Broad appeal, few dividing lines':levels.every(v=>v<=35)?'Few of these paintings appealed':'Your ratings stayed close together',text:'Your anchored ratings kept most paintings close together. The answers describe their absolute appeal, but do not support a dividing visual preference.',findingIds:[],workIds:[],basis:'recorded-appeal-range'};
  }
  const favouriteSummary = composeFavouriteSummary({
    works,
    favourites: portrait.preferenceEvidence.explicitFavourites,
    patterns: tastePatterns.favouriteConnections?.patterns || []
  });
  if (favouriteSummary) {
    portrait.favouriteSummary = favouriteSummary;
    if (!['explicit-choice-contrast','direct-response-reading','direct-context-reports','prospectively-tested-appeal','recurring-observed-appeal'].includes(portrait.profileSummary.basis)) portrait.profileSummary = favouriteSummary;
  }
  portrait.signature=inquiryState.signature;
  portrait.reading=inquiryState.reading;
  portrait.answerConnections=answerConnections(portrait,works,rounds);
  portrait.quizReading=quizReading(portrait,works);
  const story=portrait.reading;
  if(story&&['chosen-favourites','prospectively-tested-appeal','recurring-observed-appeal'].includes(portrait.profileSummary.basis)){
    portrait.summaryBeforeReading=portrait.profileSummary;
    portrait.profileSummary={title:story.title,text:story.text,basis:'personal-reading',
      workIds:story.workIds,findingIds:[story.id],threads:story.qualities};
  }else if(inquiryState.qualities.length&&['chosen-favourites','prospectively-tested-appeal','recurring-observed-appeal'].includes(portrait.profileSummary.basis)){
    const threads=inquiryState.qualities.slice(0,2),lead=threads[0];
    portrait.summaryBeforeReading=portrait.profileSummary;
    portrait.profileSummary={title:threads.map(t=>t.title).join(' & '),threads,basis:'visual-preferences',
      text:'You gave higher appeal scores to works with '+lead.title.toLowerCase()+' in '+lead.supportingSetCount+' of '+lead.total+' sets.',
      workIds:lead.workIds.slice(0,2),findingIds:threads.map(t=>t.id)};
  }
  portrait.observations.sort((a,b)=>b.priority-a.priority);
  portrait.nextSteps=unique([...portrait.intelligence.nextSteps,...portrait.nextSteps].map(item=>JSON.stringify(item))).map(item=>JSON.parse(item));
  return portrait;
}
