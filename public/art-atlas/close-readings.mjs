import {AXES} from './engine.mjs';

// Define the alternatives before looking at any answers. Every pair compares
// works from the same panel. Unknown reviews never stand in for absence.
const questions = [
  ['layered-space','open-expanse','depth','open space','Follow a path into the distance, then look at a broad stretch of sky. Which holds you longer?'],
  ['landscape','layered-space','natural settings','depth','Try an interior with rooms leading into rooms beside a landscape with a shallow horizon.'],
  ['visible-paint-marks','precise-rendering','visible brushwork','precise edges','Step close enough to see the strokes, then step back until they disappear. Does the appeal change?'],
  ['material-detail','narrative-detail','surface detail','story clues','Look for a carefully painted object. Is the pleasure in the surface or in guessing why it is there?'],
  ['intimate-figures','human-relationships','figures seen up close','interactions between people','Compare a solitary face with a conversation seen from across a room.'],
  ['pattern-rhythm','geometric-structure','repeated shapes','geometric structure','Compare the rhythm of a crowd with the still geometry of a building.'],
  ['dramatic-light','visible-gesture','dramatic light','expressive gestures','Look for two ways of directing your eye, a pool of light and a reaching hand.'],
  ['imagined-world','expressive-distortion','imaginary worlds','distorted forms','Try a fantastic scene painted precisely beside a familiar subject with altered proportions.'],
  ['open-expanse','narrative-detail','open space','story clues','Compare a quiet expanse with a scene full of small incidents. Where would you spend a second minute?']
];
const name = item => item.work.shortTitle || item.work.title;
const artistCount = (items, rows) => new Set(items.map(i=>rows.get(i.work.id)?.artist).filter(Boolean)).size;
const strongest = pairs => [...pairs].sort((a,b)=>Math.abs(b.gap)-Math.abs(a.gap))[0];
const picture = (item, label) => ({id:item.work.id, label, measures:[['Appeal',item.value]]});
function evidence(pair, label) {
  return {roundId:pair.roundId, workIds:[pair.a.work.id,pair.b.work.id], label,
    detail:[pair.a,pair.b].map(i=>name(i)+' · appeal '+i.value).join(' / ')};
}

function contrasts(sets, rows, left, right) {
  const groups = {against:[], first:[], second:[]};
  for (const {entry,items} of sets) {
    const cells = [[],[],[]];
    for (const item of items) {
      const v = rows.get(item.work.id)?.values;
      if (![0,1].includes(v?.[left]) || ![0,1].includes(v?.[right])) continue;
      const code = v[left]+2*v[right];
      if (code !== 3) cells[code].push(item);
    }
    // Select on the remaining annotations alone, before consulting the gap.
    for (const [key,i,j] of [['against',1,2],['first',1,0],['second',2,0]]) {
      let best;
      for (const a of cells[i]) for (const b of cells[j]) {
        const x=rows.get(a.work.id).values, y=rows.get(b.work.id).values;
        const known=Object.keys(x).filter(k=>k!==left && k!==right && x[k]!=null && y[k]!=null);
        const differences=known.filter(k=>x[k]!==y[k]).length;
        if (known.length<8) continue;
        const cost=differences+(14-known.length)*.5;
        if (!best || cost<best.cost) best={a,b,cost,roundId:entry.round.id};
      }
      if (best) groups[key].push({...best,gap:best.a.value-best.b.value});
    }
  }
  return groups;
}

// Check the two qualities within one artist where possible. The ratings
// may come from different panels, so this is a cross-reference, never a vote.
function sameArtist(pairs,side,rows) {
  const other=side==='a'?'b':'a';
  const id=item=>rows.get(item.work.id)?.artist;
  const matches=pairs.flatMap(p=>pairs.flatMap(q=>{
    const a=p[side], b=q[other], artist=id(a);
    if (!artist || artist!==id(b)) return [];
    return [{a,b,gap:a.value-b.value,roundIds:[...new Set([p.roundId,q.roundId])]}];
  }));
  const match=strongest(matches.filter(m=>m.gap<=-15))||strongest(matches);
  if (!match)return null;
  const {a,b,gap,roundIds}=match;
  const text='Within the work of '+a.work.artist+', '+name(a)+' scored '+a.value+' and '+name(b)+' scored '+b.value+'. '+
    (Math.abs(gap)<15?'That comparison is close.':gap>0?'The same difference shows up even with the artist held constant.':'Here the order reverses.')+
    (roundIds.length===2?' You rated them in separate groups.':'');
  return {text,workIds:[a.work.id,b.work.id],roundIds,gap};
}

function visualReading(q, groups, rows) {
  const [x,y,left,right,prompt]=q;
  const {against,first,second}=groups;
  const aWins=against.filter(p=>p.gap>=15), bWins=against.filter(p=>p.gap<=-15);
  const [support,counter,lead,other,side]=aWins.length>bWins.length
    ? [aWins,bWins,left,right,'a'] : [bWins,aWins,right,left,'b'];
  const pair=strongest(support);
  const close=against.filter(p=>Math.abs(p.gap)<15);
  const artists=artistCount(support.map(p=>p[side]),rows);
  if (pair && support.length>=3 && artists>=3 && support.length>=2*(counter.length+close.length)) {
    const winner=pair[side], foil=side==='a'?pair.b:pair.a, exception=strongest(counter);
    const within=sameArtist(against,side,rows);
    const title=lead[0].toUpperCase()+lead.slice(1)+' came out ahead of '+other;
    const text=name(winner)+' scored '+winner.value+' for appeal, against '+foil.value+' for '+name(foil)+'. When one work had '+lead+' and the other had '+other+', the first led by at least 15 points in '+support.length+' of '+against.length+' comparisons.';
    const boundary=exception?'It went the other way with '+name(exception[side==='a'?'b':'a'])+' over '+name(exception[side])+'.':'The higher scores span '+artists+' artists. Subject and technique also varied.';
    return {features:[x,y],id:'contrast-'+x+'-'+y,title,text,boundary,prompt,within,kind:'Where your choices split',
      priority:Math.min(8,support.length)-counter.length-close.length/2,
      pictures:[picture(winner,lead),picture(foil,other)],
      support:support.map(p=>evidence(p,'Higher appeal with '+lead)),
      counter:[...counter.map(p=>evidence(p,'Higher appeal with '+other)),...close.map(p=>evidence(p,'Less than 15 points apart'))]};
  }
  // Do two different qualities each survive the absence of the other?
  // A multi-cell panel can illustrate either path, never count twice.
  const used=new Set();
  const independent = pairs=>pairs.filter(p=>{
    if(used.has(p.roundId))return false;
    used.add(p.roundId);
    return true;
  });
  const arms=first.length<=second.length?[independent(first),independent(second)]:[independent(second),independent(first)].reverse();
  const wins=arms.map(ps=>ps.filter(p=>p.gap>=15 && p.a.value>=65));
  if(!wins.every((ps,i)=>ps.length>=2 && ps.length*3>=arms[i].length*2 && artistCount(ps.map(p=>p.a),rows)>=2))return null;
  if (artistCount(wins.flat().map(p=>p.a),rows)<3) return null;
  const [a,b]=wins.map(strongest);
  const explain=(p,feature)=>name(p.a)+' scored '+p.a.value+' with '+feature+', ahead of '+name(p.b)+' at '+p.b.value+'.';
  const counts=wins.map((ps,i)=>ps.length+' of '+arms[i].length);
  return {features:[x,y],id:'both-'+x+'-'+y,kind:'Two ways in',title:'Room for both '+left+' and '+right,
    text:explain(a,left)+' '+explain(b,right),
    boundary:'Each appeared without the other. Against paintings with neither, '+left+' stood out in '+counts[0]+' comparisons and '+right+' in '+counts[1]+'.',
    prompt,priority:Math.min(8,Math.min(...wins.map(ps=>ps.length))*2),
    pictures:[picture(a.a,left),picture(b.a,right)],
    support:wins.flatMap((ps,i)=>ps.map(p=>evidence(p,'Higher appeal with '+[left,right][i]+' alone'))),
    counter:arms.flatMap((ps,i)=>ps.filter(p=>!wins[i].includes(p)).map(p=>evidence(p,'No clear advantage with high appeal')))};
}

export function compareQualities(sets,rows) {
  return questions.map(q=>visualReading(q,contrasts(sets,rows,q[0],q[1]),rows))
    .filter(Boolean).sort((a,b)=>b.priority-a.priority);
}

// Look for opposite orderings inside the *same* response map. Never
// subtract a score on one axis from a score on a different axis.
const axes = {
  achievement:['Admiration and appeal point to different paintings','appealed more','earned more admiration for its making','Which would you take home, and which would you show someone learning to paint?'],
  attention:['What holds you can surprise you','appealed more','held more of your attention','Give the less appealing painting another minute. What keeps your eye there?'],
  connection:['The harder picture felt more personal','felt easier to understand','felt more personal','Try giving the more personal work a title before you read its label.'],
  returnResponse:['A stronger pull to revisit the less unsettling work','felt more unsettling','drew a stronger wish to return','Would you spend another visit in front of the calmer work?'],
  reading:['The less clear scene leaves more possibilities','felt clearer','suggested more interpretations','Describe what is happening, then try two different endings.'],
  attraction:['Curiosity beyond enjoyment','gave you more enjoyment','made you more curious','Which would you look up after leaving the gallery?']
};
export function compareJudgments(entries) {
  const findings=[];
  for(const [axis,[title,x,y,prompt]] of Object.entries(axes)) {
    const seen=new Set(), comparisons=[];
    for(const {round,answer} of entries) {
      if(round.kind!=='grid'||round.axis!==axis||round.brief||round.evidence?.brief||round.anchorIds?.length)continue;
      const fresh=round.works.filter(w=>!seen.has(w.id));
      round.works.forEach(w=>seen.add(w.id));
      const pairs=[];
      for(const a of fresh)for(const b of fresh) {
        const u=answer.points[a.id],v=answer.points[b.id];
        const gap=Math.min(u[0]-v[0],v[1]-u[1]);
        if(gap>=25)pairs.push({a,b,u,v,gap,roundId:round.id});
      }
      if(pairs.length)comparisons.push(pairs.sort((a,b)=>b.gap-a.gap)[0]);
    }
    if(!comparisons.length)continue;
    const {a,b,u,v}=strongest(comparisons);
    const show=w=>w.shortTitle||w.title;
    const {xName,yName}=AXES[axis];
    const pic=(w,p)=>({id:w.id,label:'',measures:[[xName,p[0]],[yName,p[1]]]});
    findings.push({id:'split-'+axis,kind:'Two judgments',title,
      text:show(a)+' '+x+', while '+show(b)+' '+y+'.',
      priority:Math.min(4,comparisons.length)+Math.min(u[0]-v[0],v[1]-u[1])/100,
      boundary:comparisons.length>1?'Those two judgments went in opposite directions in '+comparisons.length+' different sets.':'This comparison comes from one pair of paintings.',
      prompt,pictures:[pic(a,u),pic(b,v)],counter:[],
      support:comparisons.map(p=>({roundId:p.roundId,workIds:[p.a.id,p.b.id],label:xName+' and '+yName,
        detail:[pic(p.a,p.u),pic(p.b,p.v)].map((item,i)=>show(i?p.b:p.a)+' · '+item.measures.map(m=>m.join(' ')).join(', ')).join(' / ')}))});
  }
  return findings.sort((a,b)=>b.priority-a.priority);
}
