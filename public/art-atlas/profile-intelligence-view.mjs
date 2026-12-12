import {TASK_COLOURS} from './task-signals.mjs';
const labels={"appeal":"Appeal","admiration":"Admiration","attention":"Attention","connection":"Connection","return":"Returning","context":"Context","recognition":"Familiarity","grouping":"Grouping","company":"Company","meaning":"Interpretation"};
const statusLabels={"supported":"Recurring","provisional":"Early","mixed":"Mixed","open":"Still open","not-explored":"Unexplored"};
const toneKeys={"appeal":"preference","admiration":"making","attention":"curiosity","connection":"connection","return":"emotion","context":"meaning","recognition":"familiarity","grouping":"curation","company":"curation","meaning":"meaning"};

export function renderProfileIntelligence({intelligence={},quizReading=[],answerConnections=[],works=[],image,esc,evidence=()=>''}={}){
  const categories=Array.isArray(intelligence.categories)?[...intelligence.categories]:[];
  const meaning=answerConnections.find(line=>line.id==='meaning');
  if(meaning&&!categories.some(c=>c.id==='meaning'))categories.push({...meaning,title:'Interpretation',status:'provisional',statusLabel:'In your interpretation rounds',conclusion:meaning.text});
  if(!categories.length)return '';
  const readings=categories.filter(category=>['supported','provisional','mixed'].includes(category.status)&&(category.support||[]).length),unresolved=categories.filter(category=>!readings.includes(category));
  // Lead with a different question from the appeal summary, when available.
  const first=answerConnections.find(l=>l.id==='context'&&l.support.some(s=>s.label==='Later selection')&&readings.some(r=>r.id===l.id))
    ||quizReading.find(line=>readings.some(r=>r.id===line.id));
  if(first)readings.unshift(...readings.splice(readings.findIndex(r=>r.id===first.id),1));
  const byId=new Map(works.map(work=>[work.id,work])),initial=0;
  function artworkIds(category){
    const sourceIds=[...new Set([...(category.support||[]),...(category.counter||[])].flatMap(row=>row.workIds||[]))];
    const selected=[...new Set(category.displayWorkIds||[])].filter(id=>sourceIds.includes(id)&&byId.has(id));
    return (selected.length?selected:sourceIds.filter(id=>byId.has(id))).slice(0,category.contextComparisons?4:3);
  }
  function picture(id){
    const work=byId.get(id),title=(work.shortTitle||work.title).replace(/ \(central ceiling scene\)$/,'');
    return `<figure><button type="button" class="tp-art" data-action="deep-art" data-work="${esc(id)}" aria-label="View ${esc(title)}">${image(work)}</button><figcaption>${esc(title)}</figcaption></figure>`;
  }
  function sameRival(m){
    if(!m)return '';
    const total=m.pairs.length;
    const count=m.wins===total?'all '+total:m.wins+' of '+total;
    const question=m.rival==='precise-rendering'?'Could fine detail explain it?':
      m.rival==='landscape'?'Does the setting explain it?':'What about '+esc(m.rivalLabel)+'?';
    const text=`In ${count} pairs matched for ${esc(m.rivalLabel)}, the work with ${esc(m.quality)} scored at least ten points ${m.direction}.`;
    return `<p class="tp-matched"><strong>${question}</strong> ${text}</p>`;
  }
  function related(reading){
    const title=reading.status==='mixed'?'Where the pattern breaks':reading.title;
    return `<details class="tp-related"><summary>${esc(title)}<span aria-hidden="true">+</span></summary>
      <p>${esc(reading.text)}</p>${sameRival(reading.matched)}${evidence(reading)}</details>`;
  }
  const topics=readings.map((category,index)=>{
    const line=answerConnections.find(l=>l.id===category.id)||quizReading.find(l=>l.id===category.id);
    const ids=typeof image==='function'?(line?.workIds||artworkIds(category)).filter(id=>byId.has(id)):[];
    const label=labels[category.id]||category.title;
    const color=TASK_COLOURS[toneKeys[category.id]]||TASK_COLOURS.description;
    const source={matched:category.matched,id:'category-'+category.id,module:'quiz-category',title:category.title,text:category.conclusion,support:category.support||[],counter:category.counter||[],sourceRoundIds:category.sourceRoundIds||[]};
    const next=category.nextComparison?.reason||category.nextComparison?.title;
    const message=line?.text||category.takeaway||category.conclusion;
    const proof=evidence(line?{...line,module:'quiz-insight'}:source,{bodyOnly:true});
    const table=line?.table;
    const scores=table?`<div class="tp-story-numbers tp-linked-scores">
      <table><thead><tr><th>Painting</th>${table.labels.map(label=>`<th>${esc(label)}</th>`).join('')}</tr></thead>
      <tbody>${table.rows.map(({workId,values,start})=>`<tr${start?' data-start':''}><th scope="row">${esc(byId.get(workId)?.shortTitle||byId.get(workId)?.title||'')}</th>${values.map(n=>`<td>${esc(String(n))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'';
    const evidenceBody=line?.explanation&&line.id!=='admiration'?`<p class="tp-connection-note">${esc(line.explanation)}</p>${scores}
      <details class="tp-profile-notes"><summary>Original answers</summary>${proof}</details>`:proof;
    return `<details class="tp-index-item" name="profile-reading" id="profile-category-${esc(category.id)}" style="--row:${index+1};--reading-color:${color}" data-evidence-status="${esc(category.status)}" ${index===initial?'open':''}>
      <summary aria-controls="reading-content-${esc(category.id)}">${esc(label)}</summary>
      <div class="tp-index-body" id="reading-content-${esc(category.id)}">
        <p class="tp-reading-conclusion">${esc(message)}</p>
        ${ids.length?`<div class="tp-index-pictures">${ids.map(picture).join('')}</div>`:''}
        <details class="tp-evidence" data-evidence-title="${esc(label)}">
          <summary aria-haspopup="dialog">See your answers <span aria-hidden="true">↗</span></summary>
          <div class="tp-evidence-body">
            ${message!==category.conclusion&&!line?`<p class="taste-evidence-explanation">${esc(category.conclusion)}</p>`:''}
            <div class="tp-topic-proof">${evidenceBody}</div>
            <details class="tp-profile-notes" style="--reading-color:${color}">
              <summary>${line?.explanation?'Other findings':'More about this pattern'}</summary>
              <p>${esc(category.statusLabel||statusLabels[category.status])}</p>
              ${line&&line.text!==category.conclusion?`<p>${esc(category.conclusion)}</p>${evidence(source,{bodyOnly:true})}`:''}
              ${(category.limits||[]).map(limit=>`<p class="tp-limit">${esc(limit)}</p>`).join('')}
              ${sameRival(category.matched)}${(category.relatedReadings||[]).map(related).join('')}
              ${next?`<div class="tp-reading-further"><p>A comparison to try</p><span>${esc(next)}</span></div>`:''}
            </details>
          </div>
        </details>
      </div>
    </details>`;
  }).join('');
  const remaining=unresolved.map(category=>`<div id="profile-category-${esc(category.id)}" data-evidence-status="${esc(category.status)}" style="--reading-color:${TASK_COLOURS[toneKeys[category.id]]||TASK_COLOURS.description}">
    <span>${esc(labels[category.id]||category.title)}</span><small>${esc(statusLabels[category.status]||category.statusLabel)}</small>
    <p>${esc(category.nextComparison?.reason||category.nextComparison?.title||'')}</p></div>`).join('');
  return `<section class="tp-intelligence" id="profile-refine">
    <div class="tp-section-heading"><h2>What your answers reveal</h2></div>
    <div class="tp-reading-index" style="--menu-rows:${Math.max(1,Math.ceil(readings.length/3))}">${topics}</div>
    ${remaining?`<details class="tp-index-unresolved" ${topics?'':'open'}><summary>Still to explore</summary>${remaining}</details>`:''}
  </section>`;
}

// The retained export name keeps existing app shells compatible.
export function createProfileReadingTabs({app}){
  app.addEventListener('click',event=>{
    if(event.target.closest('.tp-index-item[open]>summary'))event.preventDefault();
  });
  app.addEventListener('toggle',event=>{
    const active=event.target;
    if(!active.matches?.('.tp-index-item')||!active.open)return;
    for(const item of active.closest('.tp-reading-index').querySelectorAll('.tp-index-item'))if(item!==active)item.open=false;
  },true);
}
