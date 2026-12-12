import {coordinates,poles,typeAxes,typeForCode} from './taste-types.mjs';
import {reproductionMeasures} from './reproduction-measures.mjs';

const sum = xs=>xs.reduce((a,b)=>a+b,0);
const mean = xs=>sum(xs)/xs.length;
const dot = (xs,ys)=>sum(xs.map((x,i)=>x*ys[i]));
const cap = x=>Math.max(-40, Math.min(40,x));
const title = w=>w.shortTitle||w.title;
const present = Number.isFinite;

function prepare(set,rows,control) {
  const vec=fn=>Array.from({length:typeAxes.length+Number(!!control)},(_,j)=>fn(j));
  const items=set.items.flatMap(item=>{
    const source=rows.get(item.work.id);
    if(!source?.review)return [];
    const measures=reproductionMeasures(item.work);
    const coords=coordinates(source.values,measures);
    if(!coords.some(present))return [];
    if(control)coords.push(present(measures?.[control])?2*measures[control]-1:null);
    return [{...item,coords,measures,artist:source.artist}];
  });
  if(items.length<2)return null;
  const columns=vec(j=>{
    const known=items.map(item=>item.coords[j]).filter(present);
    const active=known.length>1&&Math.max(...known)-Math.min(...known)>=.5;
    // Centre among the known observations. Missing cells have zero leverage.
    return items.map(({coords})=>active&&present(coords[j])?coords[j]-mean(known):0);
  });
  const centre=mean(items.map(item=>item.value)),y=items.map(item=>cap(item.value-centre));
  const gram=vec(i=>vec(j=>dot(columns[i],columns[j])/items.length));
  const cov=columns.map(column=>dot(column,y)/items.length);
  return {items,gram,cov,roundId:set.entry.round.id};
}

// The identity penalty keeps the matrix positive definite.
// Averaging within each set prevents a quartet counting as six votes.
function fit(groups) {
  const vec=fn=>groups[0].cov.map((_,j)=>fn(j));
  const matrix=vec(i=>[...vec(j=>sum(groups.map(g=>g.gram[i][j]))+Number(i===j)),...vec(j=>Number(i===j))]);
  for(let i=0;i<matrix.length;i++){
    const pivot=matrix[i][i];
    matrix[i]=matrix[i].map(n=>n/pivot);
    for(let j=0;j<matrix.length;j++)if(i!==j){
      const factor=matrix[j][i];
      matrix[j]=matrix[j].map((n,k)=>n-factor*matrix[i][k]);
    }
  }
  const inverse=matrix.map(row=>row.slice(matrix.length));
  const totals=vec(i=>sum(groups.map(g=>g.cov[i])));
  const beta=inverse.map(row=>dot(row,totals));
  const scatter=vec(j=>Math.sqrt(sum(groups.map(g=>
    dot(inverse[j],vec(k=>g.cov[k]-dot(g.gram[k],beta)))**2))));
  return {beta,scatter};
}

function evidencePair(group,j,direction){
  // Select the widest feature contrast, then the closest match on the
  // remaining axes. The rating gap is never used to pick the pair.
  let best;
  for(const a of group.items)for(const b of group.items){
    const x=a.coords[j],y=b.coords[j];
    if(!present(x)||!present(y)||direction*(x-y)<.5)continue;
    const cost=sum(typeAxes.map((_,i)=>i===j?0:present(a.coords[i])&&present(b.coords[i])?Math.abs(a.coords[i]-b.coords[i]):1));
    const quality=Math.abs(x-y)*10-cost;
    if(best&&best.quality>=quality)continue;
    best={roundId:group.roundId,workIds:[a.work.id,b.work.id],quality,artist:a.artist,label:typeAxes[j].name,
      scores:[a.value,b.value],coordinates:[x,y],gap:a.value-b.value,
      detail:title(a.work)+' · '+a.value+' / '+title(b.work)+' · '+b.value};
  }
  return best;
}

const texture=[
  ['lightness','lighter tones','darker tones','Compare how much of each picture sits in the light.'],
  ['tonalSpread','strong contrasts of light and dark','a narrow range of tones','Squint until the details disappear. Which masses of light and shadow remain?'],
  ['hueDiversity','a broader mix of hues','a smaller family of hues','Try counting colour families instead of looking for the brightest patch.'],
  ['edgeDensity','closely packed edges','fewer changes of edge','Compare the number of small interruptions along a line across each image.'],
  ['edgeFocus','detail gathered in a few areas','detail spread across the surface','Where does the eye come to rest when the detail thins out?'],
  ['diagonals','more diagonal edges','more upright or level edges','Trace the strongest slant in each image. Where does it lead?'],
  ['horizontal','more horizontal than vertical emphasis','more vertical than horizontal emphasis','Follow the longest uninterrupted line in the painting.']
];
function visualFootnote(groups){
  const notes=[];
  for(const [key,more,less,prompt] of texture){
    const contrasts=groups.flatMap(({items,roundId})=>{
      const sorted=items.filter(i=>present(i.measures?.[key])).sort((a,b)=>b.measures[key]-a.measures[key]);
      const a=sorted[0],b=sorted.at(-1);
      if(!a||a.measures[key]-b.measures[key]<.35)return [];
      return [{roundId,a,b,gap:a.value-b.value}];
    });
    if(contrasts.length<6)continue;
    const direction=Math.sign(sum(contrasts.map(p=>cap(p.gap))));
    if(!direction)continue;
    const wins=contrasts.filter(p=>direction*p.gap>=12);
    const first=direction>0?'a':'b',other=direction>0?'b':'a';
    if(wins.length<Math.max(5,contrasts.length*.75)||new Set(wins.map(p=>p[first].artist).filter(Boolean)).size<3)continue;
    const example=wins.slice().sort((a,b)=>Math.abs(b.gap)-Math.abs(a.gap))[0];
    const label=direction>0?more:less;
    const entries=contrasts.map(p=>({roundId:p.roundId,workIds:[p[first].work.id,p[other].work.id],
      detail:title(p[first].work)+' · '+p[first].value+' / '+title(p[other].work)+' · '+p[other].value,
      label:wins.includes(p)?'Higher appeal with '+label:'Close or reversed'}));
    notes.push({key,label,prompt,lead:wins.length*2-contrasts.length,
      title:'A detail in the reproductions',workIds:[example[first].work.id,example[other].work.id],
      text:'In '+wins.length+' of '+contrasts.length+' sets, the reproduction with '+label+' scored higher for appeal. Compare '+title(example[first].work)+' with '+title(example[other].work)+'.',
      support:entries.filter((_,i)=>wins.includes(contrasts[i])),counter:entries.filter((_,i)=>!wins.includes(contrasts[i])),
      alternatives:['This is the clearest of seven image comparisons. Scale, crop and lighting can change the measurements.']});
  }
  return notes.sort((a,b)=>b.lead-a.lead)[0]||null;
}

// A repeat can challenge the original reading, but never increases its support.
// Compare only the same works within both responses.
function reversedOnReturn(checks,wins){
  for(const {entry,items} of checks){
    const sourceId=entry.round.evidence?.repeatOf;
    const pair=sourceId&&wins.find(p=>p.roundId===sourceId);
    if(!pair)continue;
    const [a,b]=pair.workIds.map(id=>items.find(item=>item.work.id===id));
    if(a&&b&&b.value-a.value>=10)return {roundId:entry.round.id,workIds:pair.workIds,values:[a.value,b.value],repeat:true};
  }
}

// A prediction can fail on a different pair from the one chosen to illustrate
// the axis. Retain that check separately, without counting an extra vote.
function challengeFor(keys,candidates,checks,wins){
  const returned=reversedOnReturn(checks,wins);
  if(returned)return returned;
  for(const c of candidates){
    if(!keys.includes(c.driver)||c.context||c.status!=='mixed')continue;
    const test=c.forecastReversals?.at(-1)||c.reversals?.at(-1);
    if(test?.workIds?.length===2&&test.values?.length===2){
      return {roundId:test.roundId,workIds:test.workIds,values:test.values,quality:polesForKey(c.driver)};
    }
    const repeat=c.repeatReversals?.at(-1);
    if(repeat?.example)return {roundId:repeat.roundId,workIds:repeat.example.workIds,values:repeat.example.values,repeat:true};
  }
  return null;
}
function polesForKey(key){
  const spec=typeAxes.find(a=>a.keys.includes(key));
  return poles[spec.poles[spec.keys.indexOf(key)]].label.toLowerCase();
}

export function buildSignature({sets,rows,candidates=[],checks=[]}){
  const groups=sets.map(set=>prepare(set,rows)).filter(Boolean);
  if(groups.length<5)return null;
  const {beta,scatter}=fit(groups);
  // Strong image associations may account for a letter. Repeat the fit with
  // that extra column before naming a preference the colour or subject shares.
  const footnote=visualFootnote(groups);
  const adjusted=footnote?fit(sets.map(set=>prepare(set,rows,footnote.key)).filter(Boolean)):null;
  const alternative=adjusted&&Math.abs(adjusted.beta.at(-1))>=Math.max(5,2.5*adjusted.scatter.at(-1));
  const challenged=new Set(candidates.filter(c=>c.contextContrast||(!c.context&&c.status==='mixed')).map(c=>c.driver));
  const axes=typeAxes.map(({name,keys,poles:letters},j)=>{
    const active=groups.filter(g=>g.gram[j][j]>0);
    const direction=Math.sign(beta[j])||1,letter=letters[direction>0?0:1];
    const pairs=active.map(g=>evidencePair(g,j,direction)).filter(Boolean);
    const wins=pairs.filter(p=>p.gap>=10);
    const artists=new Set(wins.map(p=>p.artist).filter(Boolean));
    const threshold=Math.max(5,2.5*scatter[j]);
    const challenge=challengeFor(keys,candidates,checks,wins);
    const unstable=keys.some(k=>challenged.has(k))||!!challenge;
    const overlap=alternative&&Math.abs(adjusted.beta.at(-1))>Math.abs(beta[j])&&direction*adjusted.beta[j]<5;
    const status=unstable?'varies':active.length<5?'sparse':
      Math.abs(beta[j])<threshold||wins.length<3||wins.filter(p=>p.coordinates[0]*direction>=.2).length<2||artists.size<3||wins.length<=pairs.filter(p=>p.gap<=-10).length?'mixed':overlap?'overlap':'clear';
    const support=status==='clear'?wins:pairs;
    const counter=status==='clear'?pairs.filter(p=>!wins.includes(p)):[];
    const notes={overlap:'This preference fades when we account for '+footnote?.label+'.',varies:challenge?.repeat?'A repeat of the same comparison went the other way.':challenge?.quality?'A prediction about '+challenge.quality+' went the other way.':'The pattern varied across comparisons.',sparse:'Too few sets separated these qualities.',mixed:'Your comparisons do not clearly favour either side.',clear:'Your higher scores leaned towards '+poles[letter].label.toLowerCase()+'.'};
    return {name,letter:status==='clear'?letter:null,status,estimate:beta[j],threshold,
      text:notes[status],sets:active.length,support,counter,challenge,artists:artists.size,
      title:name+' · '+(status==='clear'?poles[letter].label:'Still open'),
      alternatives:['Each example is the most visually distinct pair on this axis in its set. The model considers all eligible works together and adjusts for the other three dimensions.']};
  });
  const code=axes.map(a=>a.letter||'·').join(''),type=typeForCode(code);
  const resolved=axes.filter(a=>a.letter);
  const best=resolved.slice().sort((a,b)=>Math.abs(b.estimate)-Math.abs(a.estimate))[0];
  // A partial profile gets a reading of its strongest contrast and a
  // question that would distinguish two neighbouring possibilities.
  const next=axes.findIndex(axis=>!axis.letter);
  const focus=best?.support.filter(p=>p.coordinates[0]*Math.sign(best.estimate)>=.2)
    .sort((a,b)=>b.quality-a.quality||b.gap-a.gap)[0];
  const detail=focus&&typeAxes[axes.indexOf(best)].keys.find(key=>rows.get(focus.workIds[0]).values[key]===1);
  const reason=detail&&rows.get(focus.workIds[0]).review?.attributes?.[detail]?.reason;
  const summary=type?.description||(best&&focus?
    'Your clearest preference was for '+poles[best.letter].label.toLowerCase()+'. Take '+title(rows.get(focus.workIds[0]).work)+'. '+(reason?reason+' ':'')+'It scored '+Math.round(focus.gap)+' points higher for appeal than '+title(rows.get(focus.workIds[1]).work)+'.':'');
  // Attach source-bound observations to the exact work they describe.
  for(const [i,axis] of axes.entries()){
    const spec=typeAxes[i];
    for(const pair of axis.support){
      const [id]=pair.workIds;
      const value=pair.coordinates[0];
      const key=spec.keys[value>0?0:1];
      if(i===3){
        const rank=Math.round((value+1)*50);
        pair.observation=rank>=75?'This reproduction ranks in the top quarter for colour intensity.':
          rank<=25?'This reproduction falls in the most muted quarter of the collection.':null;
      }else if(key&&value!==0)pair.observation=rows.get(id).review?.attributes?.[key]?.reason;
    }
  }
  return {version:1,code,axes,resolved:resolved.length,sets:groups.length,
    title:type?.title||resolved.map(a=>poles[a.letter].label).join(' · '),
    summary,prompt:type?.prompt||typeAxes[next]?.question,
    footnote,examples:[...new Set(resolved.flatMap(axis=>axis.support.filter(pair=>pair.coordinates[0]*Math.sign(axis.estimate)>=.2).map(p=>p.workIds[0])))].slice(0,4)};
}
