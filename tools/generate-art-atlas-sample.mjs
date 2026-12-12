// Rebuild the public example entirely from the catalogue and simulated choices.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {replay} from './replay-art-atlas-intelligence.mjs';
import {createDifficultEditRecord,setDifficultEditRemoval} from '../public/art-atlas/difficult-edit.mjs';
import {allowsMultipleNeighbourReasons} from '../public/art-atlas/contrast-rounds.mjs';
import {reproductionMeasures} from '../public/art-atlas/reproduction-measures.mjs';
import {coordinates} from '../public/art-atlas/taste-types.mjs';
import reviews from '../public/art-atlas/artwork-attribute-reviews.json' with {type:'json'};

const clamp=n=>Math.max(0,Math.min(100,Math.round(n)));
const noise=(key,range)=>Math.abs([...key].reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0)|0,17))%(range*2+1)-range;
const features=w=>Object.fromEntries(Object.entries(reviews.reviews[w.id]?.attributes||{}).map(([k,v])=>[k,({present:1,absent:0})[v.status]]));
function appeal(work){
  const v=features(work);
  const [subject,space,surface,colour]=coordinates(v,reproductionMeasures(work));
  return 52-16*subject+17*space-13*surface+12*colour+7*(v['dramatic-light']||0)+noise(work.id,7);
}
function respond({round:r,index,answer,base,level,records}){
  if(r.unavailable)return answer;
  const sorted=[...r.works].sort((a,b)=>level(b)-level(a)).map(w=>w.id);
  if(r.kind==='exercise'&&r.exerciseKind==='difficult-edit'){
    const draft=createDifficultEditRecord(r.works,{},[],{id:'sample-'+r.id,now:index+1000});
    const record={...setDifficultEditRemoval(draft,sorted.at(-1),r.works),presentedIds:base.workIds,confirmed:true,finishedAt:index+2000};
    records.push(record);
    return {...base,record};
  }
  if(r.kind==='contrast'){
    const a={...base,contrastKind:r.contrastKind};
    if(r.contrastKind==='keep-leave')return {...a,keepId:sorted[0],leaveId:sorted.at(-1)};
    if(r.contrastKind==='chronology')return {...a,orderedIds:sorted,uncertainIds:sorted.slice(1,2),orderReviewed:true};
    if(r.contrastKind==='neighbour'){
      const reason=r.relationshipOptions?.[0]?.id;
      return {...a,neighbourId:sorted[0],noGoodNeighbour:false,...(allowsMultipleNeighbourReasons(r)?{relationshipIds:reason?[reason]:[]}:{relationshipId:reason})};
    }
    return {...a,preferredId:sorted[0],noPreference:false};
  }
  if(r.kind==='choice-grid'&&r.selectionMode==='shortlist'){
    const negative=r.evidence.construct==='overall-dislikes';
    const selectedIds=(negative?sorted.reverse():sorted).filter(id=>{
      const score=level(r.works.find(w=>w.id===id));
      return negative?score<=35:score>=65;
    }).slice(0,Math.min(r.maxChoices||4,6));
    return {...answer,selectedIds,explicitNone:!selectedIds.length};
  }
  if(r.kind==='statements')return {...answer,claims:Object.fromEntries(r.statements.map(s=>[s.id,2+noise(s.id,2)]))};
  if(r.kind==='grid'){
    const points=Object.fromEntries(r.works.map(w=>{
      const v=features(w),a=level(w),n=noise(w.id+r.axis,12);
      const story=Number(v['narrative-detail']||0),strange=Number(v['imagined-world']||0),gesture=Number(v['visible-gesture']||0);
      const values={
        achievement:[a,34+41*(v['precise-rendering']||0)+18*story+n],
        attention:[a,35+22*gesture+34*strange+16*story+n],
        connection:[72-38*strange-20*(v['expressive-distortion']||0)+n,a+8*gesture-n],
        reading:[78-48*strange+n,21+35*story+26*strange-n],
        returnResponse:[21+37*strange+30*(v['expressive-distortion']||0)+n,a+12*story-n]
      };
      return [w.id,(values[r.axis]||[a,55+n]).map(clamp)];
    }));
    return {...answer,points};
  }
  return answer;
}

const blocks=Number(process.argv[2]||2);
await replay('gallery-visitor',appeal,blocks,{respond,async capture({data,history,profile,block}){
  const rounds=history.map(r=>data.shown[r.id]);
  const sample={simulation:true,rounds,answers:data.answers};
  const raw=JSON.stringify(sample)+'\n';
  const skipped=history.filter(r=>data.answers[r.id].skipped);
  console.log({rounds:rounds.length,skipped:skipped.map(r=>[r.id,r.kind,r.unavailable]),size:raw.length,signature:profile.signature?.code,favourites:profile.preferenceEvidence.explicitFavourites?.length,readings:profile.intelligence.closeReadings.map(r=>r.id)});
  if(block!==blocks-1)return;
  assert.equal(skipped.length,0);
  await fs.writeFile(new URL('./art-atlas-preview/sample-study.json',import.meta.url),raw);
}});
