// Run with node tools/experiment-art-readings.mjs. Only the private fixture
// is read. Perturb paintings within a set, retaining the original score scale.
import {buildSample} from './art-atlas-preview/sample-profile.mjs';
import {buildTasteInquiry} from '../public/art-atlas/taste-inquiry.mjs';
import {personalReading} from '../public/art-atlas/personal-reading.mjs';
import {collectTastePatternSources} from '../public/art-atlas/taste-axes.mjs';
import {resolveArtworkAttributes} from '../public/art-atlas/artwork-quality-review.mjs';
import annotationReviews from '../public/art-atlas/artwork-attribute-reviews.json' with {type:'json'};

const data=buildSample(),{works,rounds,portrait}=data;
const rows=new Map(works.map(work=>{
  const review=resolveArtworkAttributes(work,{annotationReviews,currentWorks:works});
  const values=Object.fromEntries(Object.entries(review?.attributes||{}).map(([k,a])=>[k,({present:1,absent:0})[a.status]??null]));
  return [work.id,{work,values,artist:work.artist?.toLowerCase(),review}];
}));
const sets=collectTastePatternSources(data).preferenceScopes.find(s=>s.channel==='personal-appeal').sets;
const candidates=portrait.intelligence.inquiry.candidates;
const challenged=new Set(candidates.filter(c=>c.contextContrast||(!c.context&&c.status==='mixed')).map(c=>c.driver));
const maps=portrait.reportedGridMaps.filter(m=>m.axis==='achievement');
let seed=4318;
const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2**32);
function shuffle(items){
  const result=[...items];
  for(let i=items.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}
const count=(results,key)=>results[key]=(results[key]||0)+1;
for(const mode of ['shuffle admiration','jitter ±5','jitter ±10','mirror appeal']){
  const results={};
  for(let i=0;i<1000;i++){
    const changed=maps.map(m=>{
      const perm=shuffle(m.points);
      return {...m,points:m.points.map((p,j)=>{
        const radius=mode==='jitter ±5'?5:10;
        const jitter=x=>Math.min(100,Math.max(0,x+Math.floor(random()*(radius*2+1))-radius));
        if(mode.startsWith('jitter'))return {...p,x:jitter(p.x),y:jitter(p.y)};
        return {...p,y:mode==='shuffle admiration'?perm[j].y:p.x};
      })};
    });
    const reading=personalReading({sets,rows,candidates,maps:changed,history:rounds,challenged});
    count(results,reading?.kind||'open');
  }
  console.log(mode,results);
}
// Refit appeal as well. Use only discovery sets, omitting forecasts and
// follow-ups that would have changed under a different response history.
const results={};
for(let i=0;i<Number(process.argv[2]||250);i++){
  const permuted=sets.map(set=>{
    const values=shuffle(set.items.map(a=>a.value));
    return {...set,items:set.items.map((item,j)=>({...item,value:values[j]}))};
  });
  const changed=maps.map(m=>{
    const perm=shuffle(m.points);
    return {...m,points:m.points.map((p,j)=>({...p,x:perm[j].x,y:perm[j].y}))};
  });
  const state={history:rounds.filter(r=>r.kind==='grid'),sources:{entries:[]},sets:permuted,checks:[],rows};
  const fit=buildTasteInquiry({state,works,rounds:[],answers:{},includeSignature:true,responseMaps:changed});
  count(results,fit.reading?.kind||'open');
}
console.log('shuffle both instruments',results);
