import {axisColours,TASK_COLOURS} from './task-signals.mjs';
import {compareJudgments,compareQualities} from './close-readings.mjs';
import {resolveArtworkAttributes} from './artwork-quality-review.mjs';
import {artworkImageAttributes} from './artwork-image.mjs';
import reviews from './artwork-attribute-reviews.json' with {type:'json'};

// Hypothetical ratings go through the same contrasts as a real profile.
// The sandbox never opens a study or writes to browser storage.
const examples=[
  {label:'Depth or space', pairs:[
    ['cassatt-omnibus','study-van-gogh-sunflowers',84,34],
    ['study-monet-japanese-footbridge','hokusai-mount-fuji',79,53],
    ['cezanne-mountain','monet-water-lilies',85,25]
  ],id:'contrast-layered-space-open-expanse'},
  {label:'Two ways in',pairs:[
    ['bosch-garden-delights','study-vermeer-pearl',92,50],
    ['velazquez-las-meninas','goya-saturn',83,40],
    ['hokusai-mount-fuji','monet-spring-flowers',78,48],
    ['monet-water-lilies','van-gogh-starry-night',88,56]
  ],id:'both-open-expanse-narrative-detail'},
  {label:'Admiration',axis:'achievement',pair:['study-vermeer-milkmaid','bosch-garden-delights',[88,53],[32,98]]},
  {label:'Connection',axis:'connection',pair:['study-morisot-cradle','add-warhol-gold-marilyn',[90,32],[25,85]]},
  {label:'Attention',axis:'attention',pair:['study-monet-japanese-footbridge','goya-saturn',[88,40],[28,92]]}
];

export function simulateExample(example,works,adjusted=false) {
  const find=id=>works.find(w=>w.id===id);
  if(example.axis) {
    const [a,b,x,y]=example.pair;
    return compareJudgments([{round:{id:'example',kind:'grid',axis:example.axis,works:[find(a),find(b)]},
      answer:{points:{[a]:x,[b]:adjusted?[...x]:y}}}])[0];
  }
  const rows=new Map();
  const sets=example.pairs.map(([a,b,x,y],index)=>{
    const items=[a,b].map((id,i)=>{
      const work=find(id), review=resolveArtworkAttributes(work,{currentWorks:works,annotationReviews:reviews});
      const values=Object.fromEntries(Object.entries(review.attributes).map(([k,v])=>[k,v.status==='present'?1:v.status==='absent'?0:null]));
      rows.set(id,{artist:work.artist,values});
      return {work,value:i===0?x:adjusted&&index===example.pairs.length-1?x:y};
    });
    return {items,entry:{round:{id:'example-'+index}}};
  });
  return compareQualities(sets,rows).find(item=>item.id===example.id);
}
export function exampleReadings(works) {
  return examples.map(example=>({label:example.label,reading:simulateExample(example,works),tied:simulateExample(example,works,true),example}));
}
const questions={
  achievement:['Appeal','Admiration','Liking and admiring','appeals more','earns more admiration for the way it was made'],
  attention:['Appeal','Attention','What holds the eye','appeals more','holds more of the viewer’s attention'],
  connection:['Understanding','Connection','A personal connection','is easier to understand','feels more personal']
};
export function mountExamples(root,works,esc) {
  const cases=exampleReadings(works).filter(c=>c.reading);
  if(!cases.length)return;
  const find=id=>works.find(w=>w.id===id);
  const name=id=>esc(find(id).shortTitle||find(id).title);
  let index=cases.findIndex(c=>c.example.axis==='achievement'),example;
  if(index<0)index=0;
  root.innerHTML=`<section class="sample-profiles"><div class="explorer-heading"><h1>Comparisons</h1>
    <p>Try different scores without changing your study.</p></div>
    <nav class="explorer-lenses" aria-label="Examples">${cases.map((c,i)=>`<button type="button" data-case="${i}">${esc(c.label)}</button>`).join('')}</nav>
    <div class="sample-panel"></div></section>`;
  const panel=root.querySelector('.sample-panel');
  const last=()=>example.pair||example.pairs.at(-1);
  function explain(){
    const current=simulateExample(example,works);
    let heading,text;
    if(example.axis){
      const [first,second,title,x,y]=questions[example.axis];
      const [a,b,u,v]=last();
      if(current){
        const [lead,other]=current.pictures;
        heading=title;
        text=`<em>${name(lead.id)}</em> ${x}. <em>${name(other.id)}</em> ${y}.`;
      }else if(u.every((n,i)=>n===v[i])){
        heading='A tie on both counts';
        text='The scores leave no way to distinguish these paintings. Try moving just one slider.';
      }else if((u[0]-v[0])*(u[1]-v[1])>0){
        heading='Both point the same way';
        text=`<em>${name(u[0]>v[0]?a:b)}</em> scores higher for both ${first.toLowerCase()} and ${second.toLowerCase()}.`;
      }else{
        heading='Too close to call';
        text='For a clear split, each painting has to lead on a different question by at least 25 points.';
      }
    }else if(current){
      heading=example.id.startsWith('both-')?'Two ways into a painting':'A path into the distance';
      text=example.id.startsWith('both-')?'The crowded scenes by Bosch and Velázquez score well. So do the open spaces in Hokusai and Monet. Each quality can appeal on its own.':'In all three pairs, the viewer favours a scene that recedes into the distance. Monet’s footbridge leads the eye away, while his water lilies spread across the surface. Those two works appeared in separate pairs.';
    }else{
      heading='The pattern weakens';
      text='The earlier scores stay the same. With this change, there are too few strong comparisons for the original reading.';
    }
    panel.querySelector('.sample-reading').innerHTML=`<h2>${heading}</h2><p>${text}</p>${current?`<div class="explorer-example"><span>Look closer</span><p>${esc(current.prompt)}</p></div>`:''}`;
  }
  function draw(){
    example=structuredClone(cases[index].example);
    for(const button of root.querySelectorAll('[data-case]'))button.setAttribute('aria-pressed',String(Number(button.dataset.case)===index));
    const tones=example.axis?axisColours(example.axis):[TASK_COLOURS.preference];
    root.style.setProperty('--lens-colour',tones.at(-1));
    const labels=example.axis?questions[example.axis].slice(0,2):['Appeal'];
    const figures=last().slice(0,2).map((id,i)=>{
      const work=find(id);
      return `<figure><button data-art="${esc(id)}" aria-label="View ${name(id)}"><img ${artworkImageAttributes(work,{sizes:'(max-width:800px) 44vw, 29vw'})} alt=""></button>
        <figcaption>${name(id)}<small>${esc(work.artist)}</small></figcaption>
        <div>${labels.map((label,j)=>{
          const value=example.axis?last()[2+i][j]:last()[2+i];
          return `<label style="--tone:${tones[j]}">${label}<output>${value}</output><input type="range" min="0" max="100" value="${value}" data-work="${i}" data-score="${j}" aria-label="${label} for ${name(id)}"></label>`;
        }).join('')}</div></figure>`;
    }).join('');
    const earlier=(example.pairs||[]).slice(0,-1).map(([a,b,x,y])=>`<li>${name(a)} · ${x}<br>${name(b)} · ${y}</li>`).join('');
    panel.innerHTML=`<div class="sample-pair">${figures}</div><aside class="explorer-detail">
      <div class="sample-reading explorer-detail-heading" aria-live="polite"></div>
      ${earlier?`<details><summary>Earlier comparisons</summary><ul>${earlier}</ul></details>`:''}
      <div class="sample-actions"><button data-tie>Match scores</button><button data-reset>Reset</button></div></aside>`;
    sync();
  }
  function sync(){
    for(const input of panel.querySelectorAll('input')){
      const v=last()[2+Number(input.dataset.work)];
      input.value=example.axis?v[input.dataset.score]:v;
      input.previousElementSibling.value=input.value;

    }
    explain();
  }
  root.addEventListener('input',({target})=>{
    if(!target.matches('input[data-score]'))return;
    const i=2+Number(target.dataset.work);
    if(example.axis)last()[i][target.dataset.score]=Number(target.value);
    else last()[i]=Number(target.value);
    sync();
  });
  root.addEventListener('click',event=>{
    const button=event.target.closest('[data-case],[data-tie],[data-reset]');
    if(!button)return;
    if(button.hasAttribute('data-case')){index=Number(button.dataset.case);draw();return;}
    if(button.hasAttribute('data-tie'))last()[3]=structuredClone(last()[2]);
    else example=structuredClone(cases[index].example);
    sync();
  });
  draw();
}
