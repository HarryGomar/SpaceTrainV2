import {qualityMarkup} from './painting-qualities.mjs';
import {PROFILE_READING_LENSES as lenses,PROFILE_READING_CATALOG as catalogue} from './profile-reading-catalog.mjs';
import {artworkImageAttributes,setArtworkImage} from './artwork-image.mjs';
import {defaultProfileReading} from './taste-family-definitions.mjs';
const readings=catalogue.filter(item=>item.status==='implemented'&&item.availability==='current');
const app=document.querySelector('#profile-explorer');
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const short=work=>work.shortTitle||work.title;
const labels={'visual-patterns':'Taste connections','different-reactions':'Taste & feeling','meaning-and-context':'Symbols & meaning','revisiting-choices':'Choices & returns','curating-and-grouping':'Curating','finding-more':'Discovering more'};
const evidenceCopy={
  'human-figures':['At least three distinct groups, six paintings and three artists.','Clear differences in human presence, with both supporting choices and exceptions.'],
  'representation':['At least three distinct groups, six paintings and three artists.','Clear differences between representation and abstraction, with opposing choices retained.'],
  'colour-intensity':['At least three distinct groups, six paintings and three artists.','Clear differences in recorded colour intensity and clear preference choices.'],
  'density-and-activity':['At least three distinct groups, six paintings and three artists.','Clear differences in detail or visual activity. These are checked separately.'],
  'depicted-action':['At least three distinct groups, six paintings and three artists.','Clear differences in depicted action, with supporting and opposing choices.'],
  'setting-and-atmosphere':['At least three distinct groups, six paintings and three artists.','Clear differences in emphasis on setting, with supporting and opposing choices.'],
  'shared-subjects':['For a changed-order reading: a completed subject-matched choice and a clear earlier preference between the exact same two paintings. The later choice must go against that earlier order.','For a recurring treatment pattern: at least two reviewed comparisons using four different paintings and two different chosen works, with the same clear treatment difference recurring.','Known descriptions of density, colour intensity, abstraction or visual activity, with fewer opposing sets than supporting sets. Unknown descriptions and no clear preference do not supply recurring support.','The original questions, offered sets, source order and remaining differences must be available. An isolated choice cannot establish a changed order or its cause.'],
  'admiration-and-appeal':['A completed map separating personal appeal from admiration of the making.','A clear difference in appeal opposite the difference in admiration, or an earlier preference comparison for the exact same set that goes against admiration.','If used, the separate preference question must come first. The paintings and original map labels stay attached; repeated sets count once.'],
  'tension-and-return':['A completed map recording felt tension and the wish to return.','A clearly stronger wish to return to a painting also placed as more unsettling.','A separate preference comparison of the same paintings, if the reading also contrasts preference with return intention.'],
  'curiosity-without-preference':['A preference comparison and a separate curiosity comparison of exactly the same paintings.','A pair with a clear difference of at least 15 points in opposite directions.'],
  'attention-without-preference':['A preference comparison and the earlier attention map for the same paintings.','Clear differences showing more attention to a work that was less preferred.'],
  'tension-and-preference':['A preference comparison and the earlier tension map for the same paintings.','A clear preference for a painting reported as more tense.'],
  'connection-without-understanding':['A completed map recording personal connection and ease of understanding separately.','The original map labels and paintings must be available. A preference claim also needs a separate preference comparison.'],
  'scene-and-interpretation':['A completed scene-and-interpretation map and a separate preference comparison of exactly the same paintings.','A contrast that separates scene clarity from possible interpretations, rather than treating them as the same response.','Clear differences, with repeated sets counted once and opposing comparisons retained.'],
  'story-rating-change':['A rating before a museum note and another after it, using the same five response choices.','The same painting, the note that was read and confirmation that it was opened.'],
  'claim-and-story-comparison':['An earlier answer agreeing that stories rarely change personal preference.','A later before-and-after comparison for the linked painting, with a changed rating.','The earlier statement must precede that museum note.'],
  'meaning-without-preference':['A preference comparison and the earlier meaning map for exactly the same paintings.','A clear preference for one work, while another received more suggested meaning or a stronger wish to interpret.'],
  'openness-and-preference':['A preference comparison and the earlier open-interpretation scale for the same paintings.','Clear differences and near ties retained, without replacing the original question with a new map.'],
  'exact-preference-repeat':['Two confirmed answers to the same preference question, with the same paintings and scale.','The original answer must come first. Clear orders, reversals and near ties are kept separately.'],
  'selection-changes':['A completed choice of one work to keep and another to leave among six.','An earlier complete preference comparison containing those same two paintings, with a clear order opposite to the later keep/leave choice.','The actual questions, offered paintings and source order. The other four stay unranked; later choices that retain the earlier order remain visible.'],
  'prospective-feature-check':['At least three earlier preference groups covering four named artists.','A prediction and its source answers recorded before the later two-painting choice.','Evidence that the tested pair had not already appeared together in earlier recorded activities.'],
  'purpose-changes-choice':['An ordinary preference comparison, followed by a different choosing brief for the same alternatives.','Clear pair orders in opposite directions, with any fixed companion painting recorded.'],
  'comparison-company':['The same pair answered under an identical preference question on two occasions.','Different surrounding paintings, with viewing order and prior exposure recorded.'],
  'chosen-groups':['A completed museum arrangement or sorting table with the actual placements.','For a close table group, every painting must sit close to every other painting in that group.'],
  'pairing-choices':['A completed neighbour choice beside one fixed painting, with the connection you selected.','An earlier complete preference comparison in which another offered candidate was clearly preferred to your chosen neighbour.','The fixed painting, pairing question, candidates and earlier answer must all be available. A no-good-neighbour answer supplies no reversal.','Comparisons that follow the earlier preference are retained too. Choosing a neighbour does not rank the other candidates.'],
  'grouping-descriptors':['A completed arrangement and known colour, date, style or visual descriptions.','Enough placed paintings to compare close or shared-room pairs with separated pairs and alternative arrangements.'],
  'grouping-recurrence':['At least two completed arrangements using the same activity and offered collection.','Actual placements for every counted pair. A missing placement is not a separation.'],
  'table-and-room-difference':['A completed sorting table and museum arrangement containing the same pair.','The paintings must be close on the table but placed in different museum rooms.'],
  'works-left-out':['A completed arrangement with a record of which paintings were actually presented.','A real earlier pair preference if the reading contrasts individual preference with the wall selection.','For a wall edit, an explicit choice between two equal-sized three-work walls.'],
  'familiarity-and-shortlist':['A confirmed familiarity grid, including an explicit None when appropriate.','A later selection from the same offered set, under its original capacity. New grids allow any number; earlier saved grids can keep a three-work limit.','The earlier familiarity response must be certain. Not sure suppresses this comparison.'],
  'artist-and-tradition-routes':['Clear preference choices linked to sourced paintings and usable artist, style or date information.','Date and tradition routes need two different comparison groups and two works. An artist route can start from one work, with that limit stated.'],
  'unrated-painting-route':['A preferred painting supported by a clear comparison.','A sourced painting that has not yet received an ordinary preference answer.','A documented connection through the artist, tradition or comparable visual descriptions.'],
  'museum-collection-route':['A preferred painting with traceable comparison evidence.','A sourced connection to its collection or to an artist represented there.'],
  'recognition-and-preference':['Actual artist or style matches, including answers left unsure.','Separate preference answers for those same paintings.','The offered labels, known attributions and any earlier name exposure must be recorded.']
};
let works=[],selected=defaultProfileReading(readings,location.hash);
const params=new URLSearchParams(location.search);
const view=params.has('examples')?'examples':params.has('types')||/^#[IN][DO][PB][VM]$/.test(location.hash)?'types':'patterns';
function header(){
  const links=[['patterns','Profile patterns'],['types','Taste profiles'],['examples','Comparisons']];
  const top=`<header class="explorer-top"><a href="./">← Art Atlas</a>
    <div class="explorer-links">${links.filter(([key])=>key!==view).map(([key,title])=>`<a href="./profiles.html${key==='patterns'?'':'?'+key}">${title} ↗</a>`).join('')}<a href="./paintings.html">Paintings ↗</a><a href="./maps.html">Maps ↗</a></div></header>`;
  if(view!=='patterns')return top+'<div class="profile-stage"></div>';
  return top+`<section class="explorer-heading"><h1>Profile patterns</h1></section><nav class="explorer-lenses" aria-label="Profile lenses">${lenses.map((lens,index)=>`<button type="button" data-lens="${lens.id}" data-colour="${index}" aria-pressed="${selected.lensId===lens.id}"><span></span>${labels[lens.id]}</button>`).join('')}</nav><section class="explorer-body"><nav class="explorer-list" aria-label="Readings in this lens"></nav><article class="explorer-detail" aria-live="polite" aria-labelledby="pattern-title" tabindex="0"></article></section>`;}
function renderSelection(focus=false){
  const index=lenses.findIndex(lens=>lens.id===selected.lensId);app.style.setProperty('--lens-colour',['#a05c43','#4e6d94','#917329','#8c6381','#7465a0','#8b7460'][index]);
  for(const button of app.querySelectorAll('[data-lens]'))button.setAttribute('aria-pressed',String(button.dataset.lens===selected.lensId));
  const list=app.querySelector('.explorer-list'),detail=app.querySelector('.explorer-detail');
  if(list.dataset.readingLens!==selected.lensId){
    list.innerHTML=readings.filter(item=>item.lensId===selected.lensId).map(item=>`<button type="button" data-reading="${item.id}" aria-pressed="${item.id===selected.id}"><i aria-hidden="true"></i><span>${esc(item.title)}</span></button>`).join('');
    list.dataset.readingLens=selected.lensId;list.scrollTop=0;list.scrollLeft=0;
  }else for(const button of list.querySelectorAll('[data-reading]'))button.setAttribute('aria-pressed',String(button.dataset.reading===selected.id));
  const pictures=selected.example.workIds.map(id=>works.find(work=>work.id===id)).filter(Boolean);
  detail.innerHTML=`<div class="explorer-detail-heading"><h2 id="pattern-title">${esc(selected.title)}</h2><p>${esc(selected.description)}</p></div><div class="explorer-pictures" data-count="${pictures.length}">${pictures.map(work=>`<figure><button type="button" data-art="${esc(work.id)}" aria-label="View ${esc(short(work))}"><img ${artworkImageAttributes(work,{sizes:"auto, (max-width:700px) 42vw, 25vw"})} alt="${esc(work.alt)}"></button><figcaption>${esc(short(work))}<small>${esc(work.artist)}</small></figcaption></figure>`).join('')}</div><div class="explorer-example"><span>Illustrative example</span><p>${esc(selected.example.text)}</p></div><button type="button" class="explorer-evidence-button" data-evidence>What evidence does this need? <span aria-hidden="true">↗</span></button>`;
  detail.scrollTop=0;
  history.replaceState(null,'','#'+selected.id);
  const chosen=app.querySelector('[data-reading="'+selected.id+'"]');
  if(window.matchMedia?.('(max-width:800px)').matches){const box=chosen.getBoundingClientRect(),viewport=list.getBoundingClientRect();if(box.left<viewport.left||box.right>viewport.right)list.scrollLeft+=box.left-viewport.left-12;}
  if(focus)chosen.focus({preventScroll:true});
}
function openEvidence(){const dialog=document.querySelector('#explorer-evidence'),signals=selected.userSignals||evidenceCopy[selected.id]||selected.requiredSignals||[],limits=selected.userLimits||selected.limits;dialog.querySelector('h2').textContent=selected.title;dialog.querySelector(':scope>div').innerHTML=`<h3>Evidence needed</h3><ul>${signals.map(text=>`<li>${esc(text)}</li>`).join('')}</ul><h3>What it can establish</h3>${limits.map(text=>`<p>${esc(text)}</p>`).join('')}${selected.researchSources?.length?`<h3>Research behind the approach</h3><p>${esc(selected.researchNote)}</p>${selected.researchSources.map(source=>`<p><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.title)} ↗</a></p>`).join('')}`:''}${selected.example.documentarySources?.length?`<h3>Artwork sources</h3>${selected.example.documentarySources.map(source=>`<p><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(short(works.find(work=>work.id===source.workId)||{title:source.workId}))} ↗</a></p>`).join('')}`:''}`;dialog.showModal();}
app.addEventListener('click',event=>{
  const lens=event.target.closest('[data-lens]');if(lens){selected=lenses.find(item=>item.id===lens.dataset.lens)?.readingIds.map(id=>readings.find(item=>item.id===id)).find(Boolean);if(selected)renderSelection();return;}
  const reading=event.target.closest('[data-reading]');if(reading){selected=readings.find(item=>item.id===reading.dataset.reading);renderSelection(true);return;}
  if(event.target.closest('[data-evidence]')){openEvidence();return;}
  const art=event.target.closest('[data-art]');if(art){const work=works.find(item=>item.id===art.dataset.art),dialog=document.querySelector('#explorer-art');setArtworkImage(dialog.querySelector('img'),work);dialog.querySelector('h2').textContent=work.title;dialog.querySelector('p').textContent=[work.artist,work.date,work.museum].filter(Boolean).join(' · ');dialog.querySelector('a').href=work.sourceUrl;
    dialog.querySelector('.art-qualities')?.remove();
    const footer=dialog.querySelector('footer');
    footer.insertAdjacentHTML('beforeend',qualityMarkup(work,esc));
    footer.scrollTop=0;
    dialog.showModal();}
});
for(const dialog of document.querySelectorAll('dialog')){
  dialog.querySelector('button').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>document.body.classList.remove('explorer-modal-open'));
  dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close();});
  dialog.addEventListener('toggle',()=>document.body.classList.toggle('explorer-modal-open',!!document.querySelector('dialog[open]')));
}
try{const response=await fetch('./artworks.json');if(!response.ok)throw Error('Artwork catalogue unavailable');works=await response.json();app.dataset.view=view;
  app.innerHTML=header();
  const stage=app.querySelector('.profile-stage');
  if(view==='patterns')renderSelection();
  else if(view==='examples'){
    const {mountExamples}=await import('./profile-examples.mjs');
    mountExamples(stage,works,esc);
  }else{
    const {mountTypeGallery}=await import('./type-gallery.mjs');
    mountTypeGallery(stage,works,esc);
  }
}catch{app.innerHTML='<p class="explorer-loading">The paintings could not load. <a href="./profiles.html">Try again</a></p>';}
