import {CONTINUOUS_PROTOCOL} from './continuous-preference.mjs';

// The ledger contains validated answers. Join by exact work and original
// round, never by title. A later response is a separate question, not an
// extra preference vote. Do not pool unrelated scales or count repeats.
const ref=(roundId,workIds,label,detail='')=>({roundId,workIds,label,detail});
const unique=xs=>[...new Set(xs)];
const extremes=(rows,key)=>[...rows].sort((a,b)=>b[key]-a[key]);
const roundRefs=groups=>groups.flatMap(({roundId,points})=>{
  const ids=points.map(p=>p.workId);
  return [ref(roundId,ids,'Your later response'),...unique(points.map(p=>p.prior)).map(prior=>
    ref(prior,points.filter(p=>p.prior===prior).map(p=>p.workId),'Earlier appeal'))];
});

function linkedMaps(maps,ledger,axis){
  const seen=new Set(),groups=[];
  for(const map of maps){
    if(!map.interpretable||map.axis!==axis)continue;
    const index=ledger.findIndex(r=>r.roundId===map.roundId);
    if(index<0)continue;
    const points=[];
    for(const p of map.points){
      if(seen.has(p.workId))continue;
      seen.add(p.workId);
      const earlier=ledger.slice(0,index).filter(r=>r.measurementScope===CONTINUOUS_PROTOCOL&&
        r.kind==='spectrum'&&Number.isFinite(r.positions?.[p.workId]));
      if(!earlier.length)continue;
      const value=earlier[0].positions[p.workId];
      if(earlier.some(r=>Math.abs(r.positions[p.workId]-value)>=15))continue;
      points.push({...p,appeal:value,prior:earlier[0].roundId});
    }
    if(points.length>=2)groups.push({roundId:map.roundId,points,complete:map.points.length===points.length});
  }
  return groups;
}

function table(groups,labels){
  return {labels:['Appeal',...labels],rows:groups.flatMap((g,i)=>extremes(g.points,'appeal').map((p,j)=>({
    workId:p.workId,start:i>0&&j===0,values:[p.appeal,p.x,p.y]
  })))};
}

// These are local reversals. Keep the other maps available, including ones
// where attention and liking agreed. Neither coordinate is elapsed time.
function attention(groups,names){
  for(const {points,roundId,complete} of groups){
    if(!complete||points.length<3)continue;
    const sorted=extremes(points,'appeal'),a=sorted.at(-1),b=sorted[0];
    if(b.appeal-a.appeal<30||a.y-b.y<30||a.y<70||a.x>35||b.x<60||
       points.some(p=>Math.abs(p.appeal-p.x)>10)||sorted[1].appeal===b.appeal||sorted.at(-2).appeal===a.appeal)continue;
    const contrast=`You liked ${names.get(b.workId)} best in this group. ${names.get(a.workId)} came last for appeal, yet held your attention more.`;
    return {id:'attention',table:table([{points}],['Later appeal','Attention']),workIds:[a.workId,b.workId],support:roundRefs([{points,roundId}]),
      text:contrast.length<=170?contrast:'Your last choice for appeal held your attention more than your first choice in this group.',
      explanation:'You rated each painting for appeal twice. Your preferences stayed much the same, even when you gave very different scores for attention.'};
  }
}

// Compare each complete group once. Appeal uses its original anchored
// scale, including when these paintings first appeared in different sets.
function connection(groups){
  const panels=groups.filter(g=>g.complete&&g.points.length>=3);
  if(panels.length<2)return;
  const wins=panels.map(g=>{
    const top=extremes(g.points,'appeal'),felt=extremes(g.points,'y'),understood=extremes(g.points,'x');
    if(top[0].appeal-top[1].appeal<10||felt[0].y-felt[1].y<15||top[0]!==felt[0]||
       understood[0].x-top[0].x<5||understood[0].y>felt[0].y-20)return null;
    return [top[0],understood[0]];
  });
  if(wins.some(pair=>!pair)||unique(panels.map(g=>g.points[0].prior)).length!==panels.length)return;
  return {id:'connection',table:table(panels,['Understood','Felt close']),workIds:wins.at(-1).map(p=>p.workId),support:roundRefs(panels),
    text:'In each group, you felt closest to your first choice. A different painting was easier to understand.',
    explanation:`In ${panels.length===2?'both groups':'all '+panels.length+' groups'}, the painting you liked most was the one you later felt closest to. A different painting was easier to understand.`};
}

function returns(groups){
  const rows=groups.flatMap(g=>g.points);
  const high=rows.filter(p=>p.appeal>=65),low=rows.filter(p=>p.appeal<=45);
  if(groups.length<3||high.length<4||low.length<3||unique(high.map(p=>p.prior)).length<3)return;
  const again=high.filter(p=>p.y>=75),calm=extremes(again,'x').at(-1),tense=extremes(again,'x')[0];
  if(again.length*4<high.length*3||calm.x>30||tense.x<65||low.every(p=>p.x>35)||low.some(p=>p.y>=75))return;
  return {id:'return',table:table(groups,['Tension','Revisit']),workIds:[calm.workId,tense.workId],support:roundRefs(groups),
    text:'You wanted to revisit paintings that made you uneasy just as you did some of the calmer ones. You’d rated both highly for appeal.',
    explanation:`You wanted another look at ${again.length} of the ${high.length} paintings you rated highly, and none of the ${low.length} you rated low. Here, high appeal starts at 65, low ends at 45 and a strong wish to return starts at 75.`};
}

function interpretation(groups){
  const panels=groups.filter(g=>g.complete&&g.points.length>=3);
  if(panels.length<3)return;
  const winners=panels.map(g=>extremes(g.points,'appeal')[0]);
  if(winners.some((p,i)=>p.y<65||p.appeal-extremes(panels[i].points,'appeal')[1].appeal<10))return;
  if(unique(winners.map(p=>p.prior)).length!==panels.length)return;
  const [clear]=extremes(winners,'x'),less=extremes(winners,'x').at(-1);
  if(clear.x<65||less.x>35)return;
  return {id:'meaning',table:table(panels,['Clarity','Openness']),workIds:[clear.workId,less.workId],support:roundRefs(panels),
    text:'Even when the scene was easy to follow, you liked having more than one way to interpret it.',
    explanation:`Your top pick in each of ${panels.length} groups scored at least 65 for openness to different readings. Your scores for how easy those scenes were to follow ranged from ${less.x} to ${clear.x}.`};
}

function context(responses,ledger,name){
  const rows=responses.filter(r=>!r.uncertain&&Number.isFinite(r.priorAppeal?.value)&&r.priorAppeal.captured&&
    r.priorAppeal.continuousProtocol===CONTINUOUS_PROTOCOL&&ledger.some((l,i)=>l.roundId===r.priorAppeal.roundId&&
      l.positions?.[r.workId]===r.priorAppeal.value&&i<ledger.findIndex(s=>s.roundId===r.roundId)));
  if(rows.length<5||new Set(rows.map(r=>r.workId)).size!==rows.length)return;
  const gains=rows.filter(r=>r.direction===1),rest=rows.filter(r=>r.direction!==1);
  if(gains.length<2||rest.length<3||Math.max(...gains.map(r=>r.priorAppeal.value))+10>Math.min(...rest.map(r=>r.priorAppeal.value)))return;
  const support=rows.flatMap(r=>[ref(r.priorAppeal.roundId,[r.workId],'Before the note'),
    ref(r.roundId,[r.workId],'After the note',r.label)]);
  const later=gains.map(g=>{
    const at=ledger.findIndex(r=>r.roundId===g.roundId);
    const choice=ledger.findLast((r,i)=>at>=0&&i>at&&['overall-dislikes','overall-favourites'].includes(r.construct)&&r.selectedIds?.includes(g.workId));
    return choice?.construct==='overall-dislikes'?{g,choice}:null;
  }).find(Boolean);
  if(later)support.push(ref(later.choice.roundId,[later.g.workId],'Later selection','You selected this painting as one you disliked.'));
  const first=later?.g||gains[0],second=gains.find(g=>g!==first);
  return {id:'context',table:{labels:['Appeal','After reading'],rows:[...rows].sort((a,b)=>a.priorAppeal.value-b.priorAppeal.value)
      .map(r=>({workId:r.workId,values:[r.priorAppeal.value,r.direction===1?'More appreciation':r.direction===0?'No change':'Less appreciation']}))},workIds:[first.workId,second.workId],support,
    text:later?`Learning the story behind ${name(first.workId)} made you appreciate it more. You still put it on your dislike list.`:'Only the paintings you liked least at first gained from knowing their stories.',
    explanation:`You read about ${rows.length} paintings. The only ones you appreciated more afterwards were the ${gains.length} you’d rated lowest.`};
}

function gallery(ledger,name,order){
  for(const r of ledger.filter(r=>r.construct==='curate')){
    const placements=r.response?.record?.placements||{};
    const picks=ledger.filter(s=>order.get(s.roundId)>order.get(r.roundId)&&['overall-favourites','overall-dislikes'].includes(s.construct));
    for(const good of picks.filter(s=>s.construct==='overall-favourites'))for(const bad of picks.filter(s=>s.construct==='overall-dislikes')){
      for(const a of good.selectedIds||[])for(const b of bad.selectedIds||[]){
        if(!placements[a]?.wallId||placements[a].wallId!==placements[b]?.wallId||a===b)continue;
        if(picks.some(s=>s.selectedIds?.includes(s.construct==='overall-favourites'?b:a)))continue;
        return {id:'grouping',workIds:[a,b],text:`You hung ${name(b)} and ${name(a)} on the same wall. Later you put the first on your dislike list and the second among your favourites.`,
          explanation:'Your gallery brought together paintings you rated very differently. Choosing what belongs in a room is a different decision from choosing what you like.',
          support:[ref(r.roundId,[a,b],'Gallery','On the same wall'),ref(good.roundId,[a],'Favourites','Selected as a favourite'),ref(bad.roundId,[b],'Dislikes','Selected as a dislike')]};
      }
    }
  }
}

function familiarity(links){
  const known=links.filter(r=>r.prior==='seen'&&['positive','negative'].includes(r.appeal));
  const yes=known.filter(r=>r.appeal==='positive'),no=known.filter(r=>r.appeal==='negative');
  if(known.length<8||yes.length!==no.length||unique(known.map(r=>r.workId)).length!==known.length)return;
  const pair=yes.flatMap(a=>no.filter(b=>b.sourceRoundId===a.sourceRoundId&&
    a.preferenceRoundIds.some(id=>b.preferenceRoundIds.includes(id))).map(b=>[a,b]))[0];
  if(!pair)return;
  return {id:'recognition',workIds:pair.map(p=>p.workId),
    text:'Among the paintings you recognised, you disliked just as many as you liked.',
    explanation:`You recognised both paintings here and later rated them in the same group. Of ${known.length} familiar works with a clear response, you liked ${yes.length} and disliked ${no.length}.`,
    support:known.flatMap(r=>[ref(r.sourceRoundId,[r.workId],'Familiarity','Seen before'),
      ...r.preferenceRoundIds.map(id=>ref(id,[r.workId],'Personal appeal'))])};
}

function appeal(inquiry){
  const pair=inquiry?.contrasts?.find(c=>c.id==='contrast-landscape-layered-space');
  if(!pair||!['landscape','layered-space'].every(driver=>inquiry.qualities?.some(q=>q.driver===driver)))return;
  const depth=pair.pictures[0].label==='depth',total=pair.support.length+pair.counter.length;
  return {id:'appeal',workIds:pair.pictures.map(p=>p.id),support:pair.support,counter:pair.counter,
    text:depth?'Part of what you like in landscapes may be the sense of distance. You often chose a scene with depth over a flatter landscape.':
      'You seem to like a view into the distance. But even a flatter landscape often beat a different scene with more depth.',
    explanation:`In ${pair.support.length===total?'all '+total:pair.support.length+' of '+total} direct comparisons, ${depth?'the scene with more depth':'the natural setting'} scored at least 15 points higher for appeal. Other differences between the paintings could matter too.`};
}

export function answerConnections(portrait,works,rounds=[]){
  const {responseLedger:ledger=[],inquiry}=portrait.intelligence;
  const names=new Map(works.map(w=>[w.id,w.shortTitle||w.title]));
  const groups=axis=>linkedMaps(portrait.reportedGridMaps,ledger,axis);
  return [attention(groups('attention'),names),connection(groups('connection')),returns(groups('returnResponse')),
    interpretation(groups('reading')),context(portrait.reportedContextChanges.responses,ledger,id=>names.get(id)),
    familiarity(portrait.intelligence.recognition.linked),appeal(inquiry),portrait.reading?.boundary,gallery(ledger,id=>names.get(id),new Map(rounds.map((r,i)=>[r.id,i])))]
    .filter(line=>line&&line.workIds.every(id=>names.get(id))&&line.support.every(r=>r.workIds.every(id=>names.get(id))));
}
