import {letterCode} from './signature-view.mjs';
import {tasteTypes,typeAxes,typeForCode,changePole} from './taste-types.mjs';
import {artworkImageAttributes} from './artwork-image.mjs';

// These are viewing suggestions, not predictions. Each caption names exactly
// what the work illustrates, including where one painting covers only part.
export const plates={
  IDPV:['add-izquierdo-sorrowful-friday','Look from the framed face to the bright cloth, then down to the fruit and candles.'],
  IDPM:['matejko-stanczyk','The jester sits apart from the celebration. A doorway gives you just enough of the other room to wonder why.'],
  IDBV:['van-gogh-night-cafe','The red walls and green table pull this room in opposite directions. For the figure at close range, compare Van Gogh’s self-portrait.','study-van-gogh-self-portrait'],
  IDBM:['add-bacon-pope','The figure grips the chair. Vertical streaks run across the body and the darkness behind it.'],
  IOPV:['klimt-kiss','Gold spreads beyond the couple, but the patterns in the two robes keep each body distinct.'],
  IOPM:['study-david-marat','The pale letter and the falling arm stand out sharply against the bare wall.'],
  IOBV:['study-matisse-dance','The gaps between five bodies give the circle its pace. In Sunflowers, follow the curves of the petals.','study-van-gogh-sunflowers'],
  IOBM:['study-morisot-cradle','Follow the veil across the child’s face. Compare the soft outlines and empty ground in Morandi’s still life.','add-morandi-still-life-1948'],
  NDPV:['study-marc-blue-horse','A blue back repeats the rise and fall of the distant hills. Follow that curve through the other colours.'],
  NDPM:['opening-cma-135428','Look from the tiny figures by the water to the castle above the trees.'],
  NDBV:['cezanne-mountain','Follow the green and ochre strokes up the slope. A patch of blue brings the mountain into view.'],
  NDBM:['tanner-waters','The figure on the water almost vanishes into the light. See how the hills grow paler in the distance in Fan Kuan’s mountain scene.','study-fan-kuan-travelers'],
  NOPV:['opening-cma-132048','Notice the long edges of the leaves. The gold between them gives each cluster of irises its shape.'],
  NOPM:['opening-cma-149590','A dark horse and a single outstretched arm divide the pale ground of the fan.'],
  NOBV:['opening-cma-125234','Look for the point where the cliff meets the blue water. Compare the marks in Hōchū’s curling waves.','japanese-waves'],
  NOBM:['monet-water-lilies','The pond fills the canvas. Notice the pale strokes between the lily pads.']
};
export function mountTypeGallery(root,works,esc){
  const byId=new Map(works.map(w=>[w.id,w]));
  const name=w=>esc(w.shortTitle||w.title);
  const image=(w,sizes)=>`<img ${artworkImageAttributes(w,{sizes})} alt="${esc(w.alt||w.title)}">`;
  let code=typeForCode(location.hash.slice(1))?.code||'NDBV';
  root.classList.add('tg-stage');
  root.innerHTML=`<section class="explorer-heading"><h1>Taste profiles</h1></section>
    <section class="explorer-body">
      <button type="button" class="tg-browse" aria-expanded="false" aria-controls="tg-index">Browse profiles <span aria-hidden="true">↓</span></button>
      <nav id="tg-index" class="explorer-list" aria-label="Taste profiles">${tasteTypes.map(t=>`<button data-code="${t.code}" style="--type-ink:${t.colour}"><i aria-hidden="true"></i>${t.title}<small>${letterCode(t.code)}</small></button>`).join('')}</nav>
      <article class="explorer-detail tg-reading" aria-live="polite" aria-labelledby="type-title"></article>
    </section>`;
  const detail=root.querySelector('.explorer-detail'),browse=root.querySelector('.tg-browse');
  const alternatives={I:'Bring a figure closer',N:'Turn to nature',D:'Look into the distance',O:'Leave more open space',P:'Sharpen the edges',B:'Loosen the brushwork',V:'Intensify the colour',M:'Soften the palette'};
  function show(reveal=false){
    const {title,description,prompt,colour}=typeForCode(code),[id,caption,companion]=plates[code],work=byId.get(id);
    const picture=w=>`<figure><button data-art="${w.id}" aria-label="View ${name(w)}">${image(w,'(max-width:800px) 80vw, 32vw')}</button><figcaption>${name(w)}<small>${esc(w.artist)}${w.date?' · '+esc(w.date):''}</small></figcaption></figure>`;
    detail.innerHTML=`<div class="explorer-detail-heading"><h2 id="type-title">${title} <small class="tg-letters">${letterCode(code)}</small></h2><p>${description}</p></div>
      <div class="explorer-pictures" data-count="${companion?2:1}">${picture(work)}${companion?picture(byId.get(companion)):''}</div>
      <div class="explorer-example"><span>Look closer</span><p>${esc(caption)} ${esc(prompt)}</p></div>
      <details class="tg-compare"><summary>Change one detail <span aria-hidden="true">+</span></summary>
        <div>${typeAxes.map(({poles:letters},i)=>{
          const letter=letters.find(l=>l!==code[i]);
          const other=typeForCode(changePole(code,i,letter));
          return `<button data-pole="${letter}" data-position="${i}" style="--detail:${other.colour}">${alternatives[letter]} <span>${other.title} ↗</span></button>`;
        }).join('')}</div>
      </details>`;
    root.style.setProperty('--lens-colour',colour);
    for(const b of root.querySelectorAll('[data-code]')){
      b.setAttribute('aria-pressed',String(code===b.dataset.code));
    }
    if(reveal){
      const title=detail.querySelector('h2');
      title.tabIndex=-1;
      title.focus({preventScroll:true});
      if(title.getBoundingClientRect().top<0)title.scrollIntoView({block:'start'});
    }
  }
  browse.addEventListener('click',()=>{
    const open=browse.getAttribute('aria-expanded')==='true';
    browse.setAttribute('aria-expanded',String(!open));
    browse.querySelector('span').textContent=open?'↓':'↑';
  });
  root.addEventListener('click',event=>{
    const btn=event.target.closest('[data-pole],[data-code]');
    if(!btn)return;
    const mobile=browse.getAttribute('aria-expanded')==='true';
    if(mobile)browse.click();
    if(!mobile&&btn.getAttribute('aria-pressed')==='true')return;
    code=btn.dataset.code||changePole(code,Number(btn.dataset.position),btn.dataset.pole);
    history.replaceState(null,'','#'+code);
    show(mobile||!btn.dataset.code);
  });
  show();
}
