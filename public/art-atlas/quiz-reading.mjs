// Select short, illustrated conclusions from validated answers. A high score
// for attention, tension or understanding can never count as a vote for liking.
export function quizReading(portrait,works){
  const byId=new Map(works.map(w=>[w.id,w.shortTitle||w.title]));
  const name=id=>byId.get(id)?.replace(/ \(central ceiling scene\)$/,'');
  const lines=[];
  const maps=portrait.reportedGridMaps.filter(m=>m.interpretable);
  function points(axis){
    const seen=new Set();
    return maps.filter(m=>m.axis===axis).flatMap(m=>m.points.flatMap(p=>{
      if(!name(p.workId)||seen.has(p.workId))return [];
      seen.add(p.workId);
      return [{...p,roundId:m.roundId}];
    }));
  }
  function add(id,label,title,text,examples){
    if(!examples.every(e=>name(e.workId)))return;
    const support=Array.from(new Set(examples.map(e=>e.roundId)),roundId=>({
      roundId,label,workIds:examples.filter(e=>e.roundId===roundId).map(e=>e.workId)
    }));
    lines.push({id,label,title,text,workIds:examples.map(e=>e.workId),support});
  }
  const attention=points('attention').filter(p=>p.x<=35&&p.y>=75).sort((a,b)=>b.y-a.y)[0];
  if(attention)add('attention','Attention','What held your attention',
    `You didn’t particularly like ${name(attention.workId)}, but it held your attention.`,[attention]);

  // Compare like with like inside each map. Select the clearest example of
  // similar understanding with very different reported personal connection.
  const connections=points('connection');
  const pairs=connections.flatMap(a=>connections.filter(b=>a.roundId===b.roundId&&
    Math.abs(a.x-b.x)<=12&&a.y>=65&&b.y<=35).map(b=>[a,b]));
  const pair=pairs.sort(([a,b],[c,d])=>(c.y-d.y)-(a.y-b.y))[0];
  if(pair){
    const [a,b]=pair;
    add('connection','Connection','Understanding and feeling',
      `You understood both paintings about equally, but you felt closer to ${name(a.workId)}.`,[a,b]);
  }
  const returns=points('returnResponse').filter(p=>p.y>=75);
  const tense=returns.filter(p=>p.x>=65).sort((a,b)=>b.x-a.x)[0];
  const calm=returns.filter(p=>p.x<=35).sort((a,b)=>a.x-b.x)[0];
  if(tense&&calm)add('return','Worth another look','You would return to both',
    `${name(calm.workId)} felt calming. ${name(tense.workId)} unsettled you. You wanted to see both again.`,[calm,tense]);

  const meaning=portrait.intelligence.closeReadings.find(r=>r.id==='split-reading');
  if(meaning){
    const [a,b]=meaning.pictures;
    lines.push({id:'meaning',label:'Interpretation',title:'Room for interpretation',
      text:`${name(a.id)} was easier to follow. ${name(b.id)} gave you more ways to read the scene.`,
      workIds:[a.id,b.id],support:meaning.support});
  }
  const changes=portrait.reportedContextChanges.responses;
  const clear=changes.filter(c=>!c.uncertain);
  const increased=clear.filter(c=>c.direction===1),unchanged=clear.filter(c=>c.direction===0);
  if(increased.length&&unchanged.length){
    const a=increased[0],b=unchanged[0];
    add('context','Background stories','When a story changes your view',
      `You liked ${name(a.workId)} more after reading about it. Your view of ${name(b.workId)} stayed the same.`,[a,b]);
  }
  const familiar=portrait.intelligence.recognition.linked.filter(r=>r.prior==='seen');
  const known=familiar.find(r=>r.appeal==='positive'),other=familiar.find(r=>r.appeal==='negative');
  if(known&&other&&known.workId!==other.workId){
    const rows=[known,other].map(r=>({...r,roundId:r.sourceRoundId}));
    add('recognition','Familiarity','Two familiar paintings',
      `You recognised both paintings. Only ${name(known.workId)} appealed to you.`,rows);
    const line=lines.find(l=>l.id==='recognition');
    if(line)for(const r of rows)for(const roundId of r.preferenceRoundIds)
      line.support.push({roundId,workIds:[r.workId],label:'Personal appeal'});
  }
  // Prefer the linked reading when multiple answers support it. Preserve
  // the original example when those answers are missing or inconclusive.
  const linked=portrait.answerConnections||[];
  return lines.map(line=>{
    const match=linked.find(item=>item.id===line.id);
    return match?{...line,...match}:line;
  });
}
