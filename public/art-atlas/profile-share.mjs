import {profileThreadColour} from './profile-summary-view.mjs';
import {poles,typeAxes,matchingTypes} from './taste-types.mjs';
import {TASK_COLOURS} from './task-signals.mjs';
import {CONTINUOUS_PROTOCOL} from './continuous-preference.mjs';
const unique=a=>[...new Set(a.filter(Boolean))],short=w=>w.shortTitle||w.title;
const sentences=(text,count=2)=>(String(text||'').match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g)||[]).slice(0,count).join(' ').trim();
const compact=(text,max=280)=>{text=String(text||'').replace(/\s+/g,' ').trim();return text.length<=max?text:text.slice(0,max-1).replace(/\s+\S*$/,'')+'…';};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const headlineKey=text=>String(text||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const highlightKinds={
  appeal:['Personal appeal','preference'],admiration:['Admiration','making'],attention:['Attention','curiosity'],
  connection:['Connection','connection'],return:['Returning','emotion']
};
const WIDE_SIZE=Object.freeze({width:1800,height:1440});
export const PROFILE_SHARE_SIZE=Object.freeze({width:1080,height:1600});

/** A share page uses the earned reading and its actual source responses. It
 * contains no raw answer archive, inferred personality type or population rank. */
export function buildProfileShareAspects({portrait={},works=[],simulation=false}={}){
  const byId=new Map(works.map(w=>[w.id,w]));
  const ledger=new Map((portrait.intelligence?.responseLedger||[]).map(row=>[row.roundId,row]));
  const observations=portrait.observations||[],summary=portrait.profileSummary||{};
  const byFinding=new Map(observations.map(observation=>[observation.id,observation]));
  const metrics=[{label:'paintings compared',value:portrait.coverage?.uniquePreferenceWorks||0},{label:'responses recorded',value:portrait.coverage?.validRounds||0}].filter(m=>m.value>0);
  const identity=id=>{const w=byId.get(id);return w?{id:w.id,title:short(w),artist:w.artist||'',image:w.image,sourceUrl:w.sourceUrl,credit:w.imageCredit||[w.museum,w.rights].filter(Boolean).join(' · ')}:null;};
  function cards(finding,{includeCounter=false}={}){
    const support=finding?.support||[];
    const evidence=includeCounter?[...support,...(finding?.counter||[])]:support;
    const sourceIds=unique(evidence.flatMap(row=>row.workIds||[]));
    const chosen=unique([...(finding?.displayWorkIds||[]).filter(id=>sourceIds.includes(id)),...sourceIds]).filter(id=>byId.has(id)).slice(0,2);
    const shared=chosen.length===2?evidence.filter(row=>chosen.every(id=>row.workIds?.includes(id))):[];
    const isMap=row=>row?.axisDefinition&&(finding?.measurementScope?.endsWith('-map')
      ? row.measurementScope===finding.measurementScope.slice(0,-4)
      : finding?.module==='tension-and-return'?row.measurementScope==='returnResponse':true);
    const matchedMap=shared.map(row=>ledger.get(row.roundId)).find(row=>isMap(row)&&chosen.every(id=>row.points?.[id]));
    return chosen.map(id=>{
      const supporting=support.some(row=>row.workIds?.includes(id));
      const ownEvidence=(supporting?support:evidence).filter(row=>row.workIds?.includes(id));
      const sources=ownEvidence.map(row=>ledger.get(row.roundId)).filter(Boolean),measures=[];
      const map=matchedMap||sources.find(row=>isMap(row)&&row.points?.[id]);
      const line=sources.find(row=>row.measurementScope===CONTINUOUS_PROTOCOL&&Number.isFinite(row.positions?.[id]));
      if(line&&!['achievement','attention'].includes(map?.measurementScope))measures.push({label:'Appeal',value:line.positions[id]});
      if(map){const d=map.axisDefinition;for(const [i,label]of [d.xName,d.yName].entries())if(!measures.some(m=>m.label.toLowerCase()===label.toLowerCase()))measures.push({label,value:map.points[id][i]});}
      return {...identity(id),measures:measures.slice(0,3),...(!supporting?{role:'counterexample'}:{})};
    });
  }
  const base={metrics,simulation,footer:'A personal reading of these comparisons',size:{...PROFILE_SHARE_SIZE}},aspects=[];
  const primary=summary.findingIds?.map(id=>byFinding.get(id)).find(Boolean)
    ||summary.threads?.map(thread=>byFinding.get(thread.id)).find(Boolean);
  let mainCards=cards(primary);
  if(!mainCards.length)mainCards=unique([...(summary.workIds||[]),...(portrait.heroWorks?.map(w=>w.workId)||[]),...(portrait.preferenceEvidence?.negativeWorkIds||[]),...(portrait.preferenceEvidence?.overallRatings||[]).map(r=>r.workId)]).filter(id=>byId.has(id)).slice(0,2).map(id=>({...identity(id),measures:(portrait.preferenceEvidence?.overallRatings||[]).some(r=>r.workId===id&&r.measurementScope==='personal-appeal-continuous-v1')?[{label:'Appeal',value:portrait.preferenceEvidence.overallRatings.find(r=>r.workId===id&&r.measurementScope==='personal-appeal-continuous-v1').score}]:[]}));
  if(mainCards.length&&summary.text)aspects.push({...base,id:'profile',label:'Your profile',eyebrow:'Your Art Atlas',headline:summary.title||'Your Art Atlas',lede:compact(sentences(summary.text,2),310),accent:profileThreadColour(primary||{}),scopeNote:primary?.counter?.length?'A different result: '+primary.counter[0].detail:primary?.boundary||sentences(primary?.alternatives?.[0]||'',1),nextQuestion:portrait.intelligence?.categories?.find(c=>c.nextComparison?.roundId)?.nextComparison?.reason||primary?.nextQuestion||'',artworks:mainCards,badge:simulation?'Simulated answers':summary.basis==='prospectively-tested-appeal'?'Checked on later work':summary.basis==='recurring-observed-appeal'?'Recurring in your answers':summary.basis==='direct-response-reading'?'Your reported response':'From your answers'});
  const favourites=unique((portrait.preferenceEvidence?.explicitFavourites||[]).map(w=>w.workId)).filter(id=>byId.has(id));
  const positive=(portrait.preferenceEvidence?.overallRatings||[]).filter(r=>r.measurementScope==='personal-appeal-continuous-v1'&&r.score>=65&&byId.has(r.workId)).sort((a,b)=>b.score-a.score),chosen=favourites.length?favourites:unique(positive.map(r=>r.workId));
  if(chosen.length)aspects.push({...base,id:'paintings',label:'Your paintings',eyebrow:'Paintings to keep close',headline:favourites.length?'From your favourites':'Paintings that appealed',lede:favourites.length?'Paintings you explicitly chose as favourites. Their arrangement here is not a ranking.':'These paintings received positive personal-appeal ratings.',badge:simulation?'Simulated answers':favourites.length?'Selected by you':'Personally rated',artworks:chosen.slice(0,6).map(id=>({...identity(id),measures:favourites.length?[]:[{label:'Appeal',value:positive.find(r=>r.workId===id).score}]})),scopeNote:favourites.length?`${favourites.length} explicitly selected favourite${favourites.length===1?'':'s'}.`:'An appeal rating is separate from an explicit favourite choice.',nextQuestion:''});
  const contrast=observations.find(observation=>{
    if(!['making-and-taste','attention-and-appeal','connection-and-understanding'].includes(observation.module))return false;
    const [first,second]=observation.displayWorkIds||[];
    return first&&second&&observation.support?.some(row=>{
      const source=ledger.get(row.roundId);
      return row.workIds?.includes(first)&&row.workIds.includes(second)&&source?.axisDefinition&&source.points?.[first]&&source.points?.[second];
    });
  });
  if(contrast)aspects.push({...base,id:'contrast',label:'A revealing contrast',eyebrow:'Two judgments, different answers',headline:contrast.title,lede:compact(sentences(contrast.text,2),310),badge:simulation?'Simulated answers':'A recorded contrast',artworks:cards(contrast),scopeNote:contrast.alternatives?.find(s=>/report|not a test|different/i.test(s))||'These are separate judgments under the original questions.',nextQuestion:''});
  const returnCategory=portrait.intelligence?.categories?.find(category=>category.id==='return');
  const returning=observations.find(o=>o.id===returnCategory?.primaryFindingId)
    ||observations.find(o=>o.module==='tension-and-return'&&o.id?.includes('return-beyond-appeal'))
    ||observations.find(o=>o.module==='tension-and-return'&&o.support?.length&&o.displayWorkIds?.length);
  if(returning)aspects.push({...base,id:'return',label:'Worth another look',eyebrow:'What invites a return',headline:returning.title,lede:compact(sentences(returning.text,2),310),badge:simulation?'Simulated answers':'Your reported wish',artworks:cards(returning,{includeCounter:true}),scopeNote:'Wish to return is your reported intention, separate from appeal and from an observed return visit.',nextQuestion:returning.nextQuestion||''});
  const illustratedRating=mainCards.find(work=>positive.some(rating=>rating.workId===work.id))?.id;
  const galleryIds=(favourites.length?favourites:unique([illustratedRating,...chosen,...(portrait.heroWorks||[]).map(w=>w.workId)]).filter(id=>byId.has(id))).slice(0,5);
  const main=aspects.find(a=>a.id==='profile');
  if(main){
    const reading=summary.basis==='personal-reading'&&portrait.reading;
    main.accent=profileThreadColour(reading?{qualityKey:reading.key}:summary.threads?.[0]||primary||{});
    if(reading){
      main.lede=reading.text;
      main.nextQuestion=reading.question;
      main.scopeNote=reading.pattern;
      main.artworks=reading.workIds.map((id,i)=>({...identity(id),measures:reading.scores[i].map((value,j)=>({label:j?'Admiration':'Appeal',value}))}));
    }
    const headings=new Set([headlineKey(summary.title)]);
    const threads=[...(summary.threads||[]),...(portrait.favouriteSummary?.threads||[])];
    main.threads=threads.flatMap((thread,index)=>{
      const title=headlineKey(thread.title);
      if(!title||headings.has(title))return [];
      headings.add(title);
      const detail=thread.knownFavouriteCount
        ?`${thread.supportingWorkCount} of ${thread.knownFavouriteCount} reviewed favourites`
        :thread.supportingSetCount?`${thread.supportingSetCount} comparison groups`:'';
      return detail?[{title:thread.title,colour:profileThreadColour(thread,index),detail}]:[];
    }).slice(0,3);
    main.gallery=galleryIds.length?galleryIds.map(identity):main.artworks;
    main.galleryLabel=favourites.length?(favourites.length>galleryIds.length?`${galleryIds.length} of your ${favourites.length} selected favourites`:'Your selected favourites'):galleryIds.length?(galleryIds.every(id=>chosen.includes(id))?'Paintings you rated highly':'Paintings that appealed'):'One of your comparisons';
    const categories=portrait.intelligence?.categories||[];
    main.highlights=categories.flatMap(category=>{
      if(!Object.hasOwn(highlightKinds,category.id)||!['supported','provisional'].includes(category.status))return [];
      const finding=byFinding.get(category.primaryFindingId)
        ||{...category,module:category.id==='return'?'tension-and-return':undefined};
      if(category.id==='appeal'&&!finding.recurring)return [];
      const title=category.readingTitle||category.title,key=headlineKey(title);
      if(!key||headings.has(key)||category.primaryFindingId&&summary.findingIds?.includes(category.primaryFindingId))return [];
      const contrasts=finding.contextComparisons?.map(group=>`${group.label} · ${group.supportingSets}/${group.comparedSets} groups favoured ${group.interest}`);
      const examples=contrasts?[]:cards(finding).filter(work=>work.measures.length>=(category.id==='appeal'?1:2));
      if(!examples.length&&!contrasts?.length)return [];
      if(category.id==='return'&&!examples.some(work=>['Felt tension','Wish to return'].every(label=>
        work.measures.some(measure=>measure.label===label&&measure.value>=65))))return [];
      headings.add(key);
      const [label,tone]=highlightKinds[category.id];
      return [{label,title,colour:TASK_COLOURS[tone],status:category.status,examples,contrasts}];
    }).sort((a,b)=>Number(b.status==='supported')-Number(a.status==='supported')).slice(0,3);
    // Keep a standalone reading tied to the same works as its evidence.
    const colours={attention:'#55759a',connection:'#786095',meaning:'#786095',return:'#986a83',context:'#667c62',recognition:'#477d7d',appeal:'#995237',admiration:'#91661c',grouping:'#427453'};
    const labels={appeal:'Appeal',admiration:'Admiration',grouping:'Grouping',attention:'Attention',meaning:'Interpretation',context:'Background stories',connection:'Connection',return:'Worth another look',recognition:'Familiarity'};
    const excerpt=l=>({id:l.id,label:l.label||labels[l.id],text:l.text,colour:colours[l.id],images:l.workIds.map(identity).filter(Boolean)});
    const excerpts=(portrait.quizReading||[]).map(excerpt).filter(l=>l.images.length&&l.text);
    const insights=excerpts.filter(l=>l.text.length<=170);
    if(insights.length)main.insights=insights;
    main.readings=[...excerpts,...(portrait.answerConnections||[]).filter(l=>labels[l.id]&&!excerpts.some(i=>i.id===l.id))
      .map(excerpt).filter(l=>l.images.length&&l.text)];
    main.exception=primary?.status==='mixed'?compact(sentences(primary.counter?.[0]?.detail,1),170):'';
  }
  for(const a of aspects){
    a.threads||=[];a.highlights||=[];
    if(a.id==='paintings'){
      if(favourites.length&&portrait.favouriteSummary?.threads?.length){
        a.favouriteLabels=portrait.favouriteSummary.threads.slice(0,3).map((q,i)=>({title:q.title,colour:profileThreadColour(q,i)}));
      }
      a.gallery=a.artworks.slice(0,5);a.galleryLabel=favourites.length?'Selected favourites · unranked':'Positively rated by you';a.accent='#55759a';}
    if(a.id==='contrast'){a.label=contrast.module==='connection-and-understanding'?'Personal connection':contrast.module==='attention-and-appeal'?'Attention':'Admiration';a.accent=TASK_COLOURS[contrast.module==='connection-and-understanding'?'connection':contrast.module==='attention-and-appeal'?'curiosity':'making'];a.lede=sentences(contrast.text,2);}
    if(a.id==='return')a.accent=TASK_COLOURS.emotion;
  }
  const signature=portrait.signature;
  if(signature?.resolved>=3){
    const profiles=matchingTypes(signature.code),complete=signature.resolved===4;
    const artworks=cards({displayWorkIds:signature.examples,support:signature.axes.flatMap(axis=>axis.support)});
    const gallery=galleryIds.length?galleryIds.map(identity):artworks;
    const shared=signature.axes.flatMap(axis=>axis.letter?[poles[axis.letter].label.toLowerCase()]:[]);
    const open=signature.axes.findIndex(axis=>!axis.letter);
    const lede=complete?profiles[0].description:
      `You lean towards ${shared[0]}, ${shared[1]} and ${shared[2]}. ${profiles.map(t=>t.title+' favours '+poles[t.code[open]].label.toLowerCase()+'.').join(' ')}`;
    if(gallery.length)aspects.push({...base,id:complete?'signature':'matches',label:'Taste profile',profiles,gallery,
      eyebrow:complete?'Art Atlas  ·  '+signature.code:'Art Atlas  ·  Two possible matches',
      headline:profiles.map(t=>t.title).join(' or '),lede,accent:profiles[0].colour,
      scopeNote:shared.join(' · '),nextQuestion:signature.prompt,artworks:artworks.length?artworks:gallery,
      badge:simulation?'Simulated answers':signature.sets+' comparison sets'});
  }
  // Keep each shareable idea independent. Use only the paintings shown in
  // the reading and never average colours or scales across reproductions.
  const palette=galleryIds.flatMap(id=>{
    const swatches=byId.get(id)?.analysis?.palette?.swatches;
    const colours=Array.isArray(swatches)?swatches.filter(c=>/^#[a-f\d]{6}$/i.test(c)).slice(0,5):[];
    return colours.length>=3?[{...identity(id),colours}]:[];
  }).slice(0,4);
  if(palette.length>=2)aspects.push({...base,id:'palette',label:'Colour palette',eyebrow:'Art Atlas',headline:favourites.length?'Colours of my favourites':'Colours that caught my eye',
    artworks:palette,lede:'Colours sampled from the digital reproductions.',accent:'#477d7d'});
  if(signature?.resolved>0){
    const qualities=signature.axes.flatMap((axis,i)=>axis.letter?[{title:poles[axis.letter].label,colour:typeAxes[i].tone}]:[]);
    const artworks=signature.examples.map(identity).filter(Boolean).slice(0,3);
    if(artworks.length)aspects.push({...base,id:'preferences',label:'Visual preferences',eyebrow:'How I look',headline:'What draws me in',
      artworks,qualities,lede:'',accent:qualities[0].colour});
  }
  // Each comparison can be shared on its own, without the rest of the profile.
  for(const h of main?.highlights||[]){
    if(!h.examples.length||aspects.some(a=>a.headline===h.title))continue;
    aspects.push({...base,id:'detail-'+aspects.length,label:h.label,eyebrow:h.label,headline:h.title,lede:'',artworks:h.examples,accent:h.colour});
  }
  for(const aspect of aspects)if(aspect.gallery?.length>=4||aspect.profiles)aspect.size=WIDE_SIZE;
  return aspects.filter(a=>a.artworks.length);
}

function loadArtwork(url){return new Promise((resolve,reject)=>{const image=new Image(),timer=setTimeout(()=>reject(Error('Image loading timed out')),8000);image.crossOrigin='anonymous';image.onload=()=>{clearTimeout(timer);resolve(image);};image.onerror=()=>{clearTimeout(timer);reject(Error('Artwork preview unavailable'));};image.src=url;});}

// A single idea at a legible scale. Fit whole phrases, including long titles,
// rather than colouring individual words or silently cutting off scores.
export async function renderProfileShareCanvas({aspect,document=globalThis.document,imageBase=document.baseURI,loadImage=loadArtwork,featuredId,insightId,showScores=true,portraitFormat=false}={}){
  await document.fonts?.ready;
  const canvas=document.createElement('canvas');
  const insight=insightId&&(aspect.readings||aspect.insights)?.find(l=>l.id===insightId);
  const wide=!insight&&!portraitFormat&&aspect.size?.width===WIDE_SIZE.width;
  Object.assign(canvas,wide?WIDE_SIZE:PROFILE_SHARE_SIZE);
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Image export is unavailable in this browser.');
  const paper='#f5f4f1',ink='#34302b',soft='#756b5e',accent=aspect.accent||'#55759a';
  ctx.fillStyle=paper;ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.textBaseline='middle';
  function block(text,x,cy,width,size,color=ink,lines=1,align='center'){
    const words=String(text||'').trim().split(/\s+/);
    let rows;
    do{
      ctx.font='400 '+size+'px Arial, Helvetica, sans-serif';
      rows=[''];
      for(const word of words){
        const next=(rows.at(-1)+' '+word).trim();
        if(rows.at(-1)&&ctx.measureText(next).width>width)rows.push(word);
        else rows[rows.length-1]=next;
      }
      if(rows.length<=lines||size<=16)break;
      size--;
    }while(true);
    ctx.fillStyle=color;ctx.textAlign=align;
    if(rows.length>lines){rows=rows.slice(0,lines);rows[lines-1]+='…';}
    rows.forEach((line,i)=>ctx.fillText(line,x,cy+(i-(rows.length-1)/2)*size*1.2,width));
    return rows.length;
  }
  const gallery=[...(aspect.gallery||aspect.artworks)];
  const cover=gallery.findIndex(w=>w.id===featuredId);
  if(cover>0)gallery.unshift(...gallery.splice(cover,1));
  const images=await Promise.all((insight?[gallery[0],...insight.images]:gallery).map(w=>loadImage(new URL(w.image,imageBase).href)));
  function picture(i,x,y,w,h){
    const img=images[i],s=Math.min(w/img.width,h/img.height);
    ctx.drawImage(img,x+(w-img.width*s)/2,y+(h-img.height*s)/2,img.width*s,img.height*s);
  }
  function caption(i,x,y,w){
    const work=gallery[i];
    const rows=block(work.title,x,y,w,wide?29:26,ink,2);
    block(work.artist,x,y+(rows>1?51:35),w,wide?24:21,soft);
  }
  const profile=aspect.id==='profile';
  const split=profile&&aspect.threads?.length>=2&&aspect.threads.slice(0,2).map(t=>t.title).join(' & ')===aspect.headline;
  if(wide){
    block(aspect.profiles?aspect.eyebrow:'Art Atlas',900,83,1600,32,soft);
    const pair=split?aspect.threads.slice(0,2):aspect.profiles;
    if(pair?.length===2){
      const join=split?' & ':' or ';
      const words=[pair[0].title,join,pair[1].title];
      const sizes=[92,64,92],colours=[pair[0].colour,soft,pair[1].colour];
      const widths=words.map((word,i)=>{
        ctx.font='400 '+sizes[i]+'px Arial, Helvetica, sans-serif';
        return ctx.measureText(word).width;
      });
      const total=widths.reduce((a,b)=>a+b),scale=Math.min(1,1640/total);
      let x=(1800-total*scale)/2;
      words.forEach((word,i)=>{
        ctx.font='400 '+sizes[i]*scale+'px Arial, Helvetica, sans-serif';
        ctx.fillStyle=colours[i];
        ctx.fillText(word,x+widths[i]*scale/2,208+(i===1?8:0));
        x+=widths[i]*scale;
      });
    }else block(aspect.headline,900,208,1600,86,accent,2);
    if(aspect.id==='paintings'){
      const labels=aspect.favouriteLabels||[];
      labels.forEach((q,i)=>block(q.title,174+(i+.5)*1452/labels.length,355,1400/labels.length,36,q.colour,2));
    }else block(aspect.lede,900,368,1310,38,ink,3);

    // Fit each reproduction at its own aspect ratio, with its caption directly below.
    function plate(i,x,y,w,h){
      const image=images[i],height=Math.min(h-102,w*image.height/image.width);
      const top=y+(h-height-102)/2;
      picture(i,x,top,w,height);
      caption(i,x+w/2,top+height+40,w);
    }
    if(gallery.length===5){
      plate(0,563,472,674,892);
      for(let i=1;i<5;i++)plate(i,i%2?60:1280,i<=2?472:926,460,438);
    }else{
      const cols=gallery.length===4?2:gallery.length,rows=gallery.length===4?2:1;
      const width=1720/cols,height=900/rows;
      gallery.forEach((_,i)=>plate(i,60+(i%cols)*width,470+Math.floor(i/cols)*height,width-40,height-20));
    }
    if(aspect.simulation)block('Simulated answers',900,1400,1500,22,soft);
    return canvas;
  }
  block('Art Atlas',540,78,900,30,ink);
  if(split){
    const [a,b]=aspect.threads;
    block(a.title+' &',540,190,960,82,a.colour);
    block(b.title,540,276,960,82,b.colour);
  }else block(aspect.headline,540,224,936,76,accent,2);
  if(aspect.id==='reading'){
    block(aspect.lede,540,438,900,40,ink,5);
    const height=906/gallery.length;
    gallery.forEach((_,i)=>{
      const top=606+i*height;
      picture(i,66,top,948,height-138);
      caption(i,540,top+height-92,920);
    });
  }else if(insight){
    block(aspect.lede,540,434,890,36,ink,4);
    picture(0,68,558,944,488);
    caption(0,540,1090,890);
    const n=insight.images.length,slot=n>1?207:350,left=n>1?525:465;
    for(let i=0;i<n;i++)picture(i+1,68+i*slot,1260,slot-16,240);
    block(insight.label,left,1286,1008-left,33,insight.colour,1,'left');
    block(insight.text,left,1413,1008-left,32,ink,6,'left');
  }else if(aspect.id==='palette'){
    const row=1060/gallery.length;
    gallery.forEach((work,i)=>{
      const y=376+i*row;
      picture(i,70,y,308,row-38);
      block(work.title,427,y+row*.24,580,31,ink,2,'left');
      block(work.artist,427,y+row*.24+58,580,23,soft,1,'left');
      const width=578/work.colours.length;
      work.colours.forEach((colour,j)=>{ctx.fillStyle=colour;ctx.fillRect(427+Math.floor(width*j),y+row*.55,Math.ceil(width),row*.23);});
    });
    block(aspect.lede,540,1500,900,24,soft);
  }else if(aspect.gallery||aspect.qualities){
    if(profile)block(aspect.lede,540,425,892,31,soft,4);
    if(aspect.qualities){
      aspect.qualities.forEach((q,i)=>block(q.title,540,349+i*52,900,39,q.colour));
    }
    const labels=aspect.favouriteLabels;
    if(labels?.length)labels.forEach((q,i)=>block(q.title,(i+.5)*980/labels.length+50,363,940/labels.length,30,q.colour,2));
    const start=aspect.qualities?350+aspect.qualities.length*52:labels?450:profile?540:354;
    const n=gallery.length;
    const rest=n-1;
    const end=rest?1054:1334;
    picture(0,68,start,944,end-start);
    caption(0,540,end+48,900);
    if(rest){
      const width=962/rest;
      for(let i=1;i<n;i++){
        const x=59+width*(i-1);
        picture(i,x+10,1206,width-20,210);
        caption(i,x+width/2,1463,width-18);
      }
    }
  }else{
    if(aspect.lede&&showScores)block(aspect.lede,540,410,886,30,soft,4);
    const start=aspect.lede&&showScores?552:370;
    const count=Math.min(2,gallery.length),height=(1460-start)/count;
    for(let i=0;i<count;i++){
      const y=start+i*height,work=gallery[i];
      picture(i,64,y,448,height-46);
      const measures=showScores?work.measures||[]:[];
      const origin=y+height/2-55-measures.length*35;
      block(work.title,567,origin,450,38,ink,2,'left');
      block(work.artist,567,origin+73,450,26,soft,1,'left');
      measures.forEach(({label,value},j)=>{
        block(label,567,origin+155+j*65,335,26,soft,2,'left');
        block(value,1010,origin+155+j*65,95,39,accent,1,'right');
      });
      if(work.role==='counterexample')block('A different response',567,y+height-47,430,22,accent,1,'left');
    }
    if(aspect.id==='return')block('Wish to return reflects a stated intention.',540,1490,930,23,soft);
  }
  if(aspect.simulation)block('Simulated answers',540,1560,900,20,soft);
  return canvas;
}

export function openProfileShare({portrait,works,aspects=buildProfileShareAspects({portrait,works}),document=globalThis.document,imageBase=document.baseURI}={}){
  if(!aspects.length)return null;
  const dialog=document.createElement('dialog');dialog.className='profile-share-dialog';
  const comparisons=aspects.filter(a=>a.id==='contrast'||a.id==='return'||a.id.startsWith('detail-'));
  const main=aspects.find(a=>a.id==='profile');
  const readings=(main?.readings||[]).map(line=>({
    id:'reading',key:line.id,label:line.label,headline:line.label,lede:line.text,accent:line.colour,
    simulation:main.simulation,artworks:line.images
  }));
  const choices=aspects.filter(a=>!comparisons.includes(a));
  if(readings.length)choices.push(readings[0]);
  const names={profile:'Poster',matches:'Taste profile',signature:'Taste profile',paintings:'Paintings',palette:'Palette',preferences:'Preferences',reading:'Readings'};
  const label=a=>comparisons.includes(a)?'Comparisons':names[a.id]||a.label;
  const order=Object.keys(names);
  choices.sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
  if(comparisons.length)choices.push(comparisons[0]);
  const buttons=(items,attr,key,name)=>items.map((a,i)=>`<button type="button" data-${attr}="${esc(key(a))}" aria-pressed="${i===0}"${a.colour||a.accent?` style="--accent:${esc(a.colour||a.accent)}"`:''}>${esc(name(a))}</button>`).join('');
  const matches=choices.find(a=>a.id==='matches');
  const group=(id,title,items)=>`<div data-${id} hidden role="group" aria-label="${title}"><p>${title}</p><div>${buttons(items,id+'-option',a=>a.key||a.id,a=>a.label)}</div></div>`;
  dialog.setAttribute('aria-label','Share your profile');
  dialog.innerHTML=`<div class="profile-share-shell">
    <header><h2>Share your profile</h2><button type="button" class="text-button" data-share-close aria-label="Close share preview">×</button></header>
    <div class="profile-share-controls" role="group" aria-label="Choose what to share">${buttons(choices,'share-aspect',a=>a.id,label)}</div>
    <div class="profile-share-options">
      ${group('matches','Possible matches',[{id:'both',label:'Both'},...(matches?.profiles||[]).map(t=>({...t,id:t.code,label:t.title}))])}
      ${group('format','Layout',[{id:'wide',label:'Wide'},{id:'portrait',label:'Portrait'}])}
      ${group('readings','Reading',readings)}
      ${group('comparisons','Comparison',comparisons)}
      <label data-summary hidden><input type="checkbox"> Include my poster summary</label>
      <div data-covers hidden role="group" aria-label="Featured painting"><p>Featured painting</p><div></div></div>
      <label data-measures hidden><input type="checkbox" checked> Include scores</label>
    </div>
    <div class="profile-share-preview">
      <button type="button" data-zoom aria-label="Enlarge preview" aria-expanded="false" hidden>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><path d="M1 6V1H6 M10 1H15V6 M15 10V15H10 M6 15H1V10"/></svg>
      </button>
      <p class="profile-share-status" role="status"></p></div>
    <footer><button class="primary-button" type="button" data-share-download disabled>Download image ↓</button><button class="text-button" type="button" data-share-native hidden disabled>Share ↗</button></footer>
  </div>`;
  document.body.append(dialog);
  const find=selector=>dialog.querySelector(selector);
  const preview=find('.profile-share-preview'),status=find('[role=status]'),download=find('[data-share-download]'),native=find('[data-share-native]');
  const covers=find('[data-covers]'),measures=find('[data-measures]'),summary=find('[data-summary]');
  const selected=attr=>find(`[data-${attr}][aria-pressed=true]`)?.getAttribute('data-'+attr);
  let active,blob=null,url=null,generation=0,featuredId;
  function select(){
    const choice=choices.find(a=>a.id===selected('share-aspect'));
    const comparison=comparisons.includes(choice),reading=choice.id==='reading';
    const line=readings.find(a=>a.key===selected('readings-option'));
    let aspect=choice,insightId;
    if(comparison)aspect=comparisons.find(a=>a.id===selected('comparisons-option'));
    if(reading){
      aspect=line;
      if(line.lede.length<=170&&summary.querySelector('input').checked){
        aspect=main;
        insightId=line.key;
      }
    }
    if(choice===matches){
      const t=matches.profiles.find(p=>p.code===selected('matches-option'));
      if(t)aspect={...matches,profiles:[t],eyebrow:'Art Atlas  ·  Possible match',headline:t.title,lede:t.description,accent:t.colour};
    }
    const canResize=choice.size?.width===WIDE_SIZE.width&&!choice.profiles;
    find('[data-format]').hidden=!canResize;
    find('[data-matches]').hidden=choice!==matches;
    find('[data-readings]').hidden=!reading||readings.length<2;
    find('[data-comparisons]').hidden=!comparison||comparisons.length<2;
    summary.hidden=!reading||line.lede.length>170;
    measures.hidden=!comparison||!aspect.artworks.some(w=>w.measures?.length);
    covers.hidden=!(aspect.gallery?.length>1);
    if(!covers.hidden){
      if(!aspect.gallery.some(w=>w.id===featuredId))featuredId=aspect.gallery[0].id;
      const list=covers.querySelector('div');
      if(list.dataset.gallery!==aspect.id){
        list.dataset.gallery=aspect.id;
        list.innerHTML=aspect.gallery.map(w=>`<button data-feature="${esc(w.id)}" type="button" title="${esc(w.title)}"><img src="${esc(new URL(w.image,imageBase).href)}" alt="${esc(w.title)}"></button>`).join('');
      }
      for(const b of list.children)b.setAttribute('aria-pressed',String(b.dataset.feature===featuredId));
    }
    return draw(aspect,insightId,canResize&&selected('format-option')==='portrait');
  }
  dialog.addEventListener('change',select);
  dialog.addEventListener('click',event=>{
    const button=event.target.closest('button[aria-pressed]');
    if(!button||button.getAttribute('aria-pressed')==='true')return;
    if(button.dataset.feature)featuredId=button.dataset.feature;
    for(const b of button.parentElement.children)b.setAttribute('aria-pressed',String(b===button));
    void select();
  });
  const zoom=find('[data-zoom]');
  function enlarge(open){
    dialog.classList.toggle('is-enlarged',open);
    zoom.setAttribute('aria-expanded',String(open));
    zoom.setAttribute('aria-label',open?'Back to share options':'Enlarge preview');
    zoom.focus({preventScroll:true});
  }
  preview.addEventListener('click',event=>{
    if(event.target.closest('canvas,[data-zoom]'))enlarge(!dialog.classList.contains('is-enlarged'));
  });
  dialog.addEventListener('cancel',event=>{
    if(!dialog.classList.contains('is-enlarged'))return;
    event.preventDefault();
    enlarge(false);
  });
  const cache=new Map();
  const loadImage=src=>{
    if(!cache.has(src))cache.set(src,loadArtwork(src).catch(error=>{cache.delete(src);throw error;}));
    return cache.get(src);
  };
  async function draw(aspect,insightId,portraitFormat){
    const current=++generation;
    active=aspect;blob=null;download.disabled=native.disabled=true;
    preview.setAttribute('aria-busy','true');
    status.textContent=preview.querySelector('canvas')?'':'Preparing your image…';
    try{
      const canvas=await renderProfileShareCanvas({aspect,document,imageBase,loadImage,insightId,portraitFormat,featuredId:aspect.gallery?featuredId:null,showScores:measures.hidden||measures.querySelector('input').checked});
      if(current!==generation||!dialog.isConnected)return;
      canvas.setAttribute('role','img');
      const insight=aspect.readings?.find(l=>l.id===insightId);
      canvas.setAttribute('aria-label',[label(aspect),aspect.headline,aspect.lede,insight?.text].filter(Boolean).join(' · '));
      preview.replaceChildren(canvas,zoom,status);
      zoom.hidden=false;
      preview.removeAttribute('aria-busy');
      status.textContent='';
      const next=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if(current!==generation||!dialog.isConnected)return;
      if(!next)throw Error('The image could not be exported.');
      if(url)URL.revokeObjectURL(url);
      blob=next;url=URL.createObjectURL(blob);
      download.disabled=false;
      const file=new File([blob],'art-atlas-'+aspect.id+'.png',{type:'image/png'});
      native.hidden=!globalThis.navigator?.canShare?.({files:[file]});
      native.disabled=native.hidden;status.textContent='';
    }catch(error){
      if(current!==generation)return;
      if(dialog.classList.contains('is-enlarged'))enlarge(false);
      preview.replaceChildren(status);preview.removeAttribute('aria-busy');status.textContent='The image could not load. Choose another view or try again.';
    }
  }
  find('[data-share-close]').addEventListener('click',()=>dialog.close());
  download.addEventListener('click',()=>{
    if(!blob)return;
    const link=document.createElement('a');
    link.href=url;
    link.download='art-atlas-'+active.id+'.png';
    link.click();
  });
  native.addEventListener('click',async()=>{
    if(!blob)return;
    const file=new File([blob],'art-atlas-'+active.id+'.png',{type:'image/png'});
    try{
      await navigator.share({files:[file],title:'My Art Atlas'});
    }catch(error){
      if(error.name!=='AbortError')status.textContent='Sharing was unavailable. You can still download the image.';
    }
  });
  dialog.addEventListener('close',()=>{
    generation++;
    if(url)URL.revokeObjectURL(url);
    dialog.remove();
  },{once:true});
  dialog.showModal();
  void select();
  return dialog;
}
