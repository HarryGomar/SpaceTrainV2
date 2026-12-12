// These are readings of choices, never personality assessments. Each lens
// pairs a visible feature with one preselected rival explanation.
const lenses={
  'visible-paint-marks':{
    rival:'landscape',settings:['outside natural settings','in natural settings'],
    label:'visible strokes and lines',
    split:["Brushwork and technique","You liked paintings with visible brushstrokes. For technique, you gave higher marks to the smoother paintings."],
    together:["Visible brushwork","Paintings with visible brushstrokes usually got higher marks for technique as well as appeal."],
    across:["Visible brushwork","You preferred visible brushstrokes in landscapes and in paintings of other subjects."],
    question:'Step back until the individual marks disappear. Does the picture lose anything?'
  },
  'layered-space':{
    rival:'intimate-figures',settings:['without a close figure','with a close figure'],
    label:'layers of depth',
    split:["Layers of space","You preferred scenes with a clear foreground and background. You rated the technique higher in flatter paintings."],
    together:["Layers of space","You liked scenes with a clear sense of distance and gave them higher marks for technique."],
    across:["Layers of space","You liked being able to see into the distance, even in paintings with a figure up close."],
    question:'Cover the farthest part of the picture. Is the foreground still enough?'
  },
  'precise-rendering':{
    rival:'intimate-figures',settings:['without a close figure','with a close figure'],
    label:'precise edges',
    split:["Precise detail","You liked sharply defined shapes. You gave higher marks for technique to paintings with softer edges."],
    together:["Precise detail","You tended to rate paintings with crisp edges higher for both appeal and technique."],
    across:["Precise detail","You preferred crisp outlines whether the painting showed a face up close or something else."],
    question:'Find the smallest edge you can still trace. Would you miss it if it dissolved?'
  },
  'intimate-figures':{
    rival:'human-relationships',settings:['without an interaction','with an interaction'],
    label:'figures seen up close',
    split:["Figures up close","You preferred close views of people. When you judged technique, you often chose the other painting."],
    together:["Figures up close","You liked close views of people and tended to rate the technique higher in those paintings."],
    across:["Figures up close","You favoured close views of people even when no one in the painting was interacting."],
    question:'Imagine the same person halfway across a room. What would you lose?'
  },
  'expressive-distortion':{
    rival:'imagined-world',settings:['in familiar worlds','in imagined worlds'],
    label:'altered shapes and proportions',
    split:["Expressive distortion","You liked the stretched shapes and tilted rooms. You gave higher marks for technique to paintings with more natural proportions."],
    together:["Expressive distortion","You often rated paintings with exaggerated proportions higher for both appeal and technique."],
    across:["Expressive distortion","You liked unusual proportions in ordinary scenes as well as in imaginary settings."],
    question:'Straighten the most unlikely shape in your mind. Does the picture feel more or less alive?'
  },
  'pattern-rhythm':{
    rival:'geometric-structure',settings:['without a geometric layout','with a geometric layout'],
    label:'repeated shapes',
    split:["Repeated shapes","You liked paintings with repeated shapes. You often rated the technique higher in paintings without them."],
    together:["Repeated shapes","You gave paintings with repeated shapes higher marks for appeal and technique."],
    across:["Repeated shapes","You preferred repeated shapes even when they formed no obvious geometric pattern."],
    question:'Start with one shape. How far can you follow its echoes?'
  },
  'narrative-detail':{
    rival:'human-relationships',settings:['without an interaction','with an interaction'],
    label:'clues to a story',
    split:["Details that tell a story","You liked paintings that hinted at a story. When judging technique, you often chose the paintings with fewer clues."],
    together:["Details that tell a story","Paintings that hinted at a story often earned higher marks from you for technique, too."],
    across:["Details that tell a story","You liked clues about what had just happened, even in scenes where people weren’t interacting."],
    question:'What is the one detail that makes you imagine a moment before this one?'
  }
};
// Short looking prompts only for source-verified works whose reviewed mark
// status agrees. A clue can illustrate a result, never contribute a vote.
const details={
  'van-gogh-starry-night':[1,'Follow the curl of a single stroke across the sky.'],
  'study-leonardo-mona-lisa':[0,'Try to find the edge of a brushstroke at the corner of her mouth.'],
  'study-hokusai-great-wave':[0,'Notice the clean boundary between the blue water and the white tips of foam.'],
  'velazquez-las-meninas':[1,'Look for the flicks of light that turn into folds of clothing.'],
  'cezanne-mountain':[1,'Follow the patches of colour until they begin to read as a mountainside.'],
  'study-monet-japanese-footbridge':[1,'Choose a water lily. See how few touches of paint it takes to make a flower.'],
  'study-munch-scream':[1,'Follow the curve of the head into the long strokes behind it.'],
  'study-david-marat':[0,'Look at the smooth transition from light to shade on the hanging arm.'],
  'add-kandinsky-impression-concert':[1,'Follow one of the dark marks into the yellow.'],
  'study-morisot-cradle':[1,'Follow the pale strokes that make the veil almost transparent.'],
  'study-rembrandt-night-watch':[1,'Move from the crowd to the small touches of paint on the brightest clothes.'],
  'van-gogh-night-cafe':[1,'Follow a stroke across the floor and see how it pulls you into the room.'],
  'add-hockney-bigger-splash':[1,'See how a handful of small white marks interrupts the stillness of the pool.']
};
const name=w=>w.shortTitle||w.title;
const mean=(items,k)=>items.reduce((n,w)=>n+w[k],0)/items.length;
const artists=items=>new Set(items.map(w=>w.artist).filter(Boolean)).size;
const span=(group,key)=>mean(group.withFeature,key)-mean(group.without,key);
function groupFor(items,key,roundId){
  const withFeature=items.filter(i=>i.values[key]===1),without=items.filter(i=>i.values[key]===0);
  if(!withFeature.length||!without.length)return null;
  return {roundId,withFeature,without};
}
function evidence(group,label){
  const items=[...group.withFeature,...group.without];
  return {roundId:group.roundId,workIds:items.map(i=>i.work.id),label,
    detail:items.map(i=>name(i.work)+' · '+i.x+(i.y==null?'':' / '+i.y)).join(' · ')};
}
function proof(groups,wins,lens){
  return {
    support:wins.map(g=>evidence(g,'Higher appeal for '+lens.label)),
    counter:groups.filter(g=>!wins.includes(g)).map(g=>evidence(g,'Close or different result')),
    alternatives:['Each set counts once. Scores are compared within a set and within the same question. Other differences between the works could also matter.']
  };
}

// Would a split this strong be common if the same admiration scores belonged
// to other paintings on their original maps? Condition on the feature selected
// by appeal. Give each set equal weight and count both signs. Tied values keep
// their multiplicity. This is a guard on the wording, not a confidence score.
export function reassignmentRate(groups){
  let distribution=new Map([[0,1]]),observed=0;
  for(const group of groups){
    const values=[...group.withFeature,...group.without].map(i=>i.y);
    const n=values.length,k=group.withFeature.length;
    if(n>8||!values.every(Number.isInteger))return 1;
    // 840 is divisible by every possible non-empty group size up to 8.
    const sum=values.reduce((a,b)=>a+b,0);
    const gap=part=>Math.round(840*(part/k-(sum-part)/(n-k)));
    observed+=gap(values.slice(0,k).reduce((a,b)=>a+b,0));
    const options=[];
    function assign(i,left,part){
      if(!left){options.push(gap(part));return;}
      for(let j=i;j<=n-left;j++)assign(j+1,left-1,part+values[j]);
    }
    assign(0,k,0);
    const next=new Map();
    for(const [prior,weight] of distribution)for(const option of options){
      const score=prior+option;
      next.set(score,(next.get(score)||0)+weight/options.length);
    }
    distribution=next;
  }
  let rate=0;
  for(const [gap,weight] of distribution)if(Math.abs(gap)>=Math.abs(observed))rate+=weight;
  return rate;
}

// The anchor is chosen by appeal alone. A map with four paintings still
// casts one vote. Never subtract admiration from liking, even on one work.
function making(key,lens,maps,roundById,item){
  const seen=new Set(),groups=[];
  for(const map of maps){
    if(map.axis!=='achievement'||!map.interpretable)continue;
    const r=roundById.get(map.roundId);
    if(!r||r.brief||r.evidence?.brief||r.anchorIds?.length||r.evidence?.repeatOf)continue;
    const fresh=map.points.filter(p=>!seen.has(p.workId));
    map.points.forEach(p=>seen.add(p.workId));
    const g=groupFor(fresh.map(p=>item(p.workId,p.x,p.y)).filter(Boolean),key,map.roundId);
    if(g)groups.push(g);
  }
  if(groups.length<4)return null;
  for(const [kind,dir] of [['split',-1],['together',1]]){
    const wins=groups.filter(g=>span(g,'x')>=15&&span(g,'y')*dir>=15);
    if(wins.length<4||wins.length*4<groups.length*3||artists(wins.flatMap(g=>g.withFeature))<3||artists(wins.flatMap(g=>g.without))<3)continue;
    if(reassignmentRate(groups)>.02)continue;
    const examples=[];
    for(const g of wins)for(const a of g.withFeature)for(const b of g.without){
      const gap=Math.min(a.x-b.x,dir*(a.y-b.y));
      if(gap<15||a.artist===b.artist)continue;
      const same=a.values[lens.rival]!=null&&a.values[lens.rival]===b.values[lens.rival]?1+a.values[lens.rival]:0;
      examples.push({a,b,gap,same,roundId:g.roundId});
    }
    if(!examples.length)continue;
    // Illustrate the result with two works alike on a rival feature if possible.
    const {a,b,roundId}=examples.sort((a,b)=>Number(b.same)-Number(a.same)||b.gap-a.gap)[0];
    const [title,text]=lens[kind];
    const other=b.work.id==='study-leonardo-mona-lisa'?'the Mona Lisa':name(b.work);
    const detail=kind==='split'?`You liked ${name(a.work)} more. For technique, you gave ${other} the higher score.`:
      `You gave ${name(a.work)} higher marks than ${other} for both appeal and technique.`;
    // Within a single panel, hold the visible feature fixed. A clear
    // reversal here sets a limit on the broader reading, not another vote.
    const reversals=groups.flatMap(g=>g.withFeature.flatMap(x=>g.withFeature.flatMap(y=>{
      if(!x.artist||!y.artist||x.artist===y.artist||x.x-y.x<30||y.y-x.y<20)return [];
      return [{x,y,roundId:g.roundId,gap:Math.min(x.x-y.x,y.y-x.y)}];
    })));
    const flip=reversals.sort((u,v)=>v.gap-u.gap)[0];
    const boundary=flip?{
      id:'admiration',workIds:[flip.x.work.id,flip.y.work.id],
      text:`Both paintings have ${lens.label}. You preferred the work by ${flip.x.work.artist} but admired ${flip.y.work.artist}’s technique more.`,
      explanation:`You often like paintings with ${lens.label}. Here both artists used it, and your ratings for appeal and technique went in opposite directions.`,
      support:[{roundId:flip.roundId,workIds:[flip.x.work.id,flip.y.work.id],label:'Same visual quality'}]
    }:null;
    return {kind,key,title,text,detail,roundId,boundary,workIds:[a.work.id,b.work.id],
      pattern:dir===1
        ?`In ${wins.length} of ${groups.length} sets, paintings with ${lens.label} scored higher for both appeal and technique. The average gap was at least 15 points on each.`
        :`In ${wins.length} of ${groups.length} sets, you preferred paintings with ${lens.label} but rated their technique lower. The average gap was at least 15 points on each.`,
      ...proof(groups,wins,lens),
      scores:[[a.x,a.y],[b.x,b.y]]};
  }
}

// A reviewed work may supply a concrete illustration for either side of a
// comparison. Keep the description local to the image, independent of scores.
const observations={
  'visible-paint-marks':{
    'velazquez-las-meninas':'a few bright strokes become the folds of a dress',
    'cezanne-mountain':'patches of colour become a mountainside',
    'van-gogh-starry-night':'strokes of paint carry the sky into a spiral',
    'study-monet-japanese-footbridge':'a few touches of paint become a water lily'
  },
  'layered-space':{
    'study-monet-japanese-footbridge':'your eye can cross the pond to the bridge and the trees beyond',
    'canon-goya-third-may':'a whole city lies behind the crowd'
  },
  'intimate-figures':{
    'canon-durer-melencolia':'the seated figure fills most of the foreground',
    'canon-goya-third-may':'the crowd presses right up to the edge of the scene'
  },
  'expressive-distortion':{
    'cezanne-mountain':'the hillside breaks into planes of colour',
    'add-dali-persistence':'the watches bend under their own weight'
  }
};
function sharedDetail(key,lens,a,b){
  const first=observations[key]?.[a.id],second=observations[key]?.[b.id];
  if(first&&second)return `In ${name(a)}, ${first}. In ${name(b)}, ${second}.`;
  return `You gave both paintings high marks. Look for ${lens.label} in ${name(a)} and ${name(b)}.`;
}

// Look for the same preference when a plausible rival is both present and
// absent. Never use the same set twice, even if it could fill both groups.
function across(key,lens,sets,item){
  const sides=[[],[]];
  for(const {entry,items} of sets){
    const rows=items.map(i=>item(i.work.id,i.value)).filter(Boolean);
    const options=sides.map((_,side)=>groupFor(rows.filter(i=>i.values[lens.rival]===side),key,entry.round.id));
    const side=options[0]&&options[1]?Number(sides[1].length<sides[0].length):Number(!options[0]);
    if(options[side])sides[side].push(options[side]);
  }
  const wins=sides.map(groups=>groups.filter(g=>span(g,'x')>=15));
  if(wins.some((gs,i)=>gs.length<3||gs.length*4<sides[i].length*3||artists(gs.flatMap(g=>g.withFeature))<3))return null;
  if(wins.flat().length<8)return null;
  const examples=wins.map(gs=>gs.flatMap(g=>g.withFeature.filter(i=>i.x>=60&&i.x-mean(g.without,'x')>=15)).sort((a,b)=>b.x-a.x));
  if(examples.some(list=>!list.length))return null;
  const a=examples[0][0],b=examples[1].find(i=>a.artist!==i.artist);
  if(!b)return null;
  const [heading,text]=lens.across;
  const title=heading;
  const counts=sides.map((gs,i)=>wins[i].length+' of '+gs.length+' sets '+lens.settings[i]);
  return {kind:'across',key,title,text,workIds:[a.work.id,b.work.id],
    detail:sharedDetail(key,lens,a.work,b.work),
    pattern:`Works with ${lens.label} averaged at least 15 points higher for appeal in ${counts.join(' and ')}.`,
    ...proof(sides.flat(),wins.flat(),lens),scores:[[a.x],[b.x]]};
}

const names={'visible-paint-marks':'Visible brushwork','precise-rendering':'Precise detail','intimate-figures':'Figures up close','pattern-rhythm':'Rhythm and repetition'};
export function visualQualities(candidates,challenged){
  return candidates.filter(c=>!c.context&&c.direction===1&&c.recurring&&!challenged.has(c.driver)&&
    c.supportingSets>=6&&c.supportingSets*3>=c.independentSets*2&&c.artistCount>=4)
    .map(c=>({driver:c.driver,qualityKey:c.driver,title:names[c.driver]||c.title,
      supportingSetCount:c.supportingSets,total:c.independentSets,artistCount:c.artistCount,
      id:'inquiry-'+c.id,workIds:c.support?.map(g=>g.example?.workIds?.[0]).filter(Boolean)||[]}));
}

// A second check uses other paintings. It can strengthen the explanation,
// but never increases the number of independent technique comparisons.
function subjectCheck(key,lens,sets,item,maps){
  const excluded=new Set(maps.filter(m=>m.axis==='achievement').flatMap(m=>m.points.map(p=>p.workId)));
  const fresh=sets.map(s=>({...s,items:s.items.filter(i=>!excluded.has(i.work.id))}));
  return across(key,lens,fresh,item);
}

function impression(reading,check){
  if(!check)return reading.text;
  if(reading.key==='visible-paint-marks'){
    return reading.kind==='split'
      ?'You liked seeing the brushstrokes in landscapes and other scenes. When judging technique, you usually gave the smoother painting higher marks.'
      :'Across landscapes and other subjects, you gave paintings higher marks for technique and appeal when you could see the brushstrokes.';
  }
  const second=reading.kind==='split'
    ?' When you judged technique, your preference usually went the other way.'
    :' You tended to give those paintings higher marks for technique, too.';
  return check.text+second;
}

export function personalReading({sets,rows,candidates,maps=[],history,challenged}){
  const leads=visualQualities(candidates,challenged);
  const lead=leads.find(c=>lenses[c.driver]);
  if(!lead)return null;
  const key=lead.driver,lens=lenses[key],roundById=new Map(history.map(r=>[r.id,r]));
  const item=(id,x,y)=>rows.has(id)?{...rows.get(id),x,y}:null;
  const reading=making(key,lens,maps,roundById,item)||across(key,lens,sets,item);
  if(!reading)return null;
  const qualities=[lead,...leads.filter(q=>q.driver!==key)].slice(0,2);
  const check=reading.kind==='across'?null:subjectCheck(key,lens,sets,item,maps);
  return {...reading,subjectCheck:check,plainText:reading.text,text:impression(reading,check),insightTitle:reading.title,qualities,title:qualities.map(q=>q.title).join(' & '),
    id:'personal-'+key+'-'+reading.kind,question:lens.question,
    notes:reading.workIds.flatMap(id=>{
      const row=rows.get(id),attr=row.review?.attributes?.[key];
      const cue=key==='visible-paint-marks'&&details[id];
      if(cue&&attr?.status===(cue[0]?'present':'absent'))return [{workId:id,text:cue[1]}];
      return attr?.status==='present'&&attr.reason?[{workId:id,text:attr.reason}]:[];
    })};
}
