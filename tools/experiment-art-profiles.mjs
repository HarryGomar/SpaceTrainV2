// Independent design simulation. No browser, saved sessions or network access.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {prepareJourneySession,extendJourneySession,restoreStudyRound} from '../public/art-atlas/deep-study.mjs';
import {isContinuousPreferenceRound} from '../public/art-atlas/continuous-preference.mjs';
import {resolveArtworkAttributes} from '../public/art-atlas/artwork-quality-review.mjs';
import catalogue from '../public/art-atlas/artworks.json' with {type:'json'};
import annotationReviews from '../public/art-atlas/artwork-attribute-reviews.json' with {type:'json'};

const measuresURL=new URL('../public/art-atlas/reproduction-measures.mjs', import.meta.url);
const pixels=!process.argv.includes('--proxy') && existsSync(measuresURL);
const {reproductionMeasures}=pixels?await import(measuresURL):{};
const axes=['IN','DO','PB','VM'];
const sum=arr=>arr.reduce((x,y)=>x+y,0);
const mean=arr=>arr.length?sum(arr)/arr.length:0;
const range=arr=>Math.max(...arr)-Math.min(...arr);
const bound=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
const pct=(x,n)=>n?+(100*x/n).toFixed(1):null;
const vector=fn=>axes.map((axis,i)=>fn(i));
const dot=(a,b)=>sum(a.map((v,i)=>v*b[i]));
const rows=new Map(catalogue.map(w=>{
  const reviews=resolveArtworkAttributes(w,{annotationReviews,currentWorks:catalogue});
  const value=k=>({present:1,absent:0})[reviews?.attributes[k]?.status];
  const contrast=(a,b)=>Number.isFinite(value(a)-value(b))?value(a)-value(b):null;
  const chroma=pixels?reproductionMeasures(w)?.chroma:w.features?.color;
  return [w.id,[contrast('intimate-figures','landscape'),contrast('layered-space','open-expanse'),
    contrast('precise-rendering','visible-paint-marks'),Number.isFinite(chroma)?2*chroma-1:null]];
}));

// Use the app's actual planner with a fixed synthetic identity. Neutral scores
// keep the route constant across methods. A panel is the sampling unit.
function series(){
  let s=prepareJourneySession(null,catalogue,1000);
  s.manifest.id='synthetic-art-profiles';
  const panels=[],seen=new Set();
  for(let block=0;block<3;block++){
    if(block)s=extendJourneySession(s,catalogue,1000+block);
    for(const raw of s.plan.slice(block*50)){
      const r=restoreStudyRound(raw,s.manifest.catalogue),ids=r.works.map(w=>w.id);
      const primary=isContinuousPreferenceRound(r)&&r.evidence.role==='discovery'&&!!r.evidence.panelNumber;
      s.shown[r.id]=raw;
      s.answers[r.id]=primary?{workIds:ids,criterion:'preference',
        positions:Object.fromEntries(ids.map(id=>[id,50])),confirmed:true}:{workIds:ids,skipped:true};
      if(!primary)continue;
      const fresh=ids.filter(id=>!seen.has(id));
      ids.forEach(id=>seen.add(id));
      if(fresh.length>=2)panels.push({id:r.id,block,ids:fresh});
    }
  }
  return panels;
}

// Missing cells cannot create contrasts. Each column is centred only on
// measured works within its panel. Insufficient spread gives zero leverage.
function design(panels){
  return panels.map(panel=>{
    const features=panel.ids.map(id=>rows.get(id));
    const columns=vector(j=>{
      const values=features.map(r=>r[j]).filter(Number.isFinite);
      const centre=mean(values);
      return values.length>=2&&range(values)>=.5
        ?features.map(r=>r[j]===null?0:r[j]-centre):features.map(()=>0);
    });
    const gram=vector(i=>vector(j=>dot(columns[i],columns[j])/features.length));
    return {...panel,features,columns,gram};
  });
}

function describe(panels){
  const info=vector(j=>panels.filter(p=>p.gram[j][j]>0).length);
  const gram=vector(i=>vector(j=>sum(panels.map(p=>p.gram[i][j]))));
  const correlation=vector(i=>vector(j=>+(gram[i][j]/Math.sqrt(gram[i][i]*gram[j][j])).toFixed(2)));
  return {sets:panels.length,works:sum(panels.map(p=>p.ids.length)),
    known:vector(j=>sum(panels.map(p=>p.features.filter(row=>row[j]!==null).length))),
    contrastingSets:info,correlation};
}

function inverse(matrix){
  const aug=matrix.map((r,i)=>[...r,...vector(j=>Number(i===j))]);
  for(let i=0;i<axes.length;i++){
    const pivot=aug[i][i];
    aug[i]=aug[i].map(x=>x/pivot);
    for(let j=0;j<axes.length;j++){
      if(i===j)continue;
      const scale=aug[j][i];
      aug[j]=aug[j].map((x,k)=>x-scale*aug[i][k]);
    }
  }
  return aug.map(r=>r.slice(axes.length));
}

// Precompute each panel's leverage for ridge estimates. Cluster variability
// is a rough signal filter, never reported as a probability or an interval.
function scoring(panels){
  const gram=vector(i=>vector(j=>sum(panels.map(p=>p.gram[i][j]))));
  const inv=inverse(gram.map((row,i)=>row.map((x,j)=>x+Number(i===j))));
  // Squared norm of row j of (I + G)^−1 X_p^T / n_p.
  const squaredWeights=panels.map(p=>vector(j=>dot(inv[j],p.gram.map(r=>dot(r,inv[j])))/p.ids.length));
  const cache=new WeakMap();
  function fit(responses){
    const evidence=panels.map((p,k)=>{
      const ys=responses[k],avg=mean(ys),y=ys.map(v=>bound(v-avg,-40,40));
      const cov=p.columns.map(x=>dot(x,y)/ys.length);
      const slopes=vector(j=>p.gram[j][j]?cov[j]/p.gram[j][j]:0);
      const centre=mean(y);
      const variance=sum(y.map(v=>(v-centre)**2))/(y.length-1);
      return {cov,slopes,variance};
    });
    const totals=vector(j=>sum(evidence.map(e=>e.cov[j])));
    const beta=inv.map(row=>dot(row,totals));
    const residuals=evidence.map((e,k)=>vector(t=>e.cov[t]-dot(panels[k].gram[t],beta)));
    const scatter=vector(j=>Math.sqrt(sum(residuals.map(r=>dot(inv[j],r)**2))));
    const result={evidence,beta,scatter};
    cache.set(responses,result);
    return result;
  }
  return (responses,method)=>{
    const {evidence,beta,scatter}=cache.get(responses)||fit(responses);
    return vector(j=>{
      const active=evidence.filter((e,i)=>panels[i].gram[j][j]>0);
      if(active.length<5)return 0;
      if(method==='votes'){
        const signs=active.map(e=>Math.abs(e.slopes[j])>=8?Math.sign(e.slopes[j]):0);
        const balance=sum(signs);
        return Math.abs(balance)>=Math.ceil(active.length*.4)?Math.sign(balance):0;
      }
      if(method==='capped'){
        const values=active.map(e=>bound(e.slopes[j],-20,20));
        return Math.abs(mean(values))>=5?Math.sign(sum(values)):0;
      }
      if(method==='permuted'){
        const nullSD=Math.sqrt(sum(evidence.map((e,k)=>e.variance*squaredWeights[k][j])));
        return Math.abs(beta[j])>Math.max(5,2.25*nullSD)?Math.sign(beta[j]):0;
      }
      const threshold=method==='ridge'?5:Math.max(5,(method==='strict'?2.5:1.8)*scatter[j]);
      return Math.abs(beta[j])>=threshold?Math.sign(beta[j]):0;
    });
  };
}

let state=0x185fa2;
const random=()=>((state=(1664525*state+1013904223)>>>0)+.5)/4294967296;
const gaussian=()=>Math.sqrt(-2*Math.log(random()))*Math.cos(2*Math.PI*random());
function sample(panels,beta,noise,level=50){
  return panels.map(p=>{
    const offset=level+12*gaussian();
    return p.features.map(row=>bound(Math.round(offset+dot(row.map(v=>v??0),beta)+noise*gaussian()),0,100));
  });
}
const methods=['votes','capped','ridge','guarded','strict','permuted'];
const scenarios=[
  ['strong',16,12],['noisy',12,20],['weak',6,20],['noise-only',0,20],['single',16,16]
];
function compare(panels){
  const score=scoring(panels),results=[];
  for(const level of [2,50,98])for(const method of methods){
    const tied=panels.map(p=>p.ids.map(()=>level));
    assert.deepEqual(score(tied,method),[0,0,0,0]);
  }
  for(const method of methods){
    const drifting=panels.map((p,i)=>p.ids.map((_,k)=>10+(i%5)*18+k));
    assert.deepEqual(score(drifting,method),[0,0,0,0]);
  }
  for(const method of ['strict','permuted'])for(let i=0;i<panels.length;i++){
    const isolated=panels.map((p,k)=>p.ids.map((_,j)=>k===i&&j===0?100:50));
    assert.deepEqual(score(isolated,method),[0,0,0,0]);
  }
  for(const [name,effect,noise] of scenarios){
    const n=192, cases=Array.from({length:n},(_,i)=>{
      const beta=vector(j=>name==='single'&&j!==Math.floor(i/16)%4?0:effect*(i & (1<<j)?1:-1));
      return {beta,a:sample(panels,beta,noise),b:sample(panels,beta,noise)};
    });
    for(const method of methods){
      let known=0,nulls=0,right=0,wrong=0,spurious=0,allCorrect=0,full=0,stable=0,reversed=0,initial=0;
      const hits=vector(()=>0), opportunities=vector(()=>0);
      for(const {beta,a,b} of cases){
        const first=score(a,method),second=score(b,method);
        if(first.every(Boolean))full++;
        if(first.every((v,j)=>v&&v===Math.sign(beta[j])))allCorrect++;
        beta.forEach((value,j)=>{
          if(value){
            known++;opportunities[j]++;
            if(first[j]===Math.sign(value)){right++;hits[j]++;}
            if(first[j]===-Math.sign(value))wrong++;
          }else{
            nulls++;
            if(first[j])spurious++;
          }
          if(!first[j])return;
          initial++;
          if(first[j]===second[j])stable++;
          if(first[j]===-second[j])reversed++;
        });
      }
      results.push({case:name,method,right:pct(right,known),wrong:pct(wrong,known),falsePole:pct(spurious,nulls),complete:pct(full,n),
        exact:pct(allCorrect,n),retest:pct(stable,initial),reversal:pct(reversed,initial),hitByAxis:hits.map((hit,j)=>pct(hit,opportunities[j]))});
    }
  }
  return results;
}
const panels=design(series());
console.log('Axes',axes,'colour source',pixels?'pixel chroma':'editorial colour proxy');
for(let i=0;i<3;i++){
  const cohort=panels.filter(p=>p.block<=i);
  console.log('Through round',(i+1)*50,JSON.stringify(describe(cohort)));
  const result=compare(cohort);
  if(process.argv.includes('--json'))console.log(JSON.stringify(result));
  else console.table(result);
}
