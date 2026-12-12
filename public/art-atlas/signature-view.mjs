import {typeAxes,poles,tasteTypes,matchingTypes,typeForCode,changePole} from './taste-types.mjs';

export const letterCode=code=>[...code].map((l,i)=>`<span style="--letter:${l==='·'?'#958777':typeAxes[i].tone}">${l}</span>`).join('');

const gallery='./profiles.html?types';
const profileLink=(type,esc)=>`<a class="tp-profile-name" style="--type-ink:${type.colour}" href="${gallery}#${type.code}">${esc(type.title)} <span aria-hidden="true">↗</span></a>`;

function profileLinks(s,esc){
  if(s.resolved===4){
    // Flip only the preference nearest its reporting threshold.
    const axis=s.axes.slice().sort((a,b)=>Math.abs(a.estimate)/a.threshold-Math.abs(b.estimate)/b.threshold)[0];
    const i=s.axes.indexOf(axis),other=typeAxes[i].poles.find(l=>l!==axis.letter);
    const t=typeForCode(changePole(s.code,i,other));
    return {names:'',detail:`<p class="tp-type-next">The closest alternative is ${profileLink(t,esc)}. It favours ${poles[other].label.toLowerCase()} where your choices leaned towards ${poles[axis.letter].label.toLowerCase()}.</p>`};
  }
  if(s.resolved===3){
    const i=s.axes.findIndex(a=>!a.letter);
    const matches=matchingTypes(s.code);
    const shared=s.axes.filter(axis=>axis.letter).map(axis=>poles[axis.letter].label.toLowerCase());
    const difference=matches.map(t=>`${profileLink(t,esc)} favours ${poles[t.code[i]].label.toLowerCase()}.`);
    return {
      names:`<p class="tp-type-next">${matches.map(t=>profileLink(t,esc)).join(' <span>or</span> ')}</p>`,
      detail:`<p>Both profiles fit your preference for ${shared[0]}, ${shared[1]} and ${shared[2]}.</p><p>${difference.join(' ')} Your answers leave that choice open.</p>`
    };
  }
  return {names:'',detail:'<p>Your choices still fit several profiles. A single match needs a clear preference for subject, space, technique and colour.</p>'};
}

const takeaways={
  N:'You often choose a stretch of land or water over a face seen up close.',
  I:'You tend to choose close views of people.',
  D:'You prefer scenes with a clear sense of distance.',
  O:'You lean towards wide, uninterrupted space.',
  P:'You tend to prefer crisp outlines and fine detail.',
  B:'You tend to prefer visible brushstrokes to a smooth finish.',
  V:'You often chose vivid colours over muted ones.',
  M:'You often chose muted colours over vivid ones.'
};

export function signatureView({signature:s,qualities=[],art,evidence,esc,get}){
  if(!s)return {link:`<a class="tp-reading-link" href="${gallery}">Taste profiles ↗</a>`,body:''};
  const complete=s.resolved===4;
  const choices=s.axes.filter(axis=>axis.letter);
  const title=complete?s.title:s.resolved===3?'Taste profiles':'Your visual preferences';
  const strongest=choices.sort((a,b)=>Math.abs(b.estimate)-Math.abs(a.estimate))[0];
  const first=Math.max(0,s.axes.indexOf(strongest));
  const code=complete?`<span class="tp-letters">${letterCode(s.code)}</span>`:'';
  const link=`<a class="tp-reading-link" href="#profile-signature">Taste profiles ↓</a>`;
  const controls=[];
  const name=id=>esc(get(id).shortTitle||get(id).title);
  const axes=s.axes.map((axis,i)=>{
    const spec=typeAxes[i],direction=Math.sign(axis.estimate)||1;
    const usable=p=>p.workIds.every(id=>get(id));
    const examples=axis.support.filter(usable);
    // Prefer an actual contrast between opposite poles with other features alike.
    const test=axis.challenge&&usable(axis.challenge)?axis.challenge:null;
    const pair=test?{workIds:test.workIds,scores:test.values}:examples.filter(p=>p.coordinates[0]*direction>=.2&&p.coordinates[1]*direction<=-.2)
      .sort((a,b)=>b.quality-a.quality)[0]||examples.find(p=>p.coordinates[0]*direction>=.2)||examples[0];
    const exception=axis.counter.filter(p=>p.gap<=-10&&p.coordinates[0]*p.coordinates[1]<0&&usable(p)).sort((a,b)=>a.gap-b.gap)[0];
    const both=[...axis.support,...axis.counter];
    const left=both.filter(p=>p.gap*Math.sign(p.coordinates[0]-p.coordinates[1])>=10).length;
    const right=both.filter(p=>p.gap*Math.sign(p.coordinates[0]-p.coordinates[1])<=-10).length;
    const middle=both.length-left-right;
    const thumb=pair?.workIds[test&&test.values[0]<test.values[1]?1:0];
    const swatch=thumb&&get(thumb)?.image;
    const label=i===2?'Technique':axis.name;
    const choice=axis.letter?poles[axis.letter].label:axis.sets?'Mixed choices':'Still open';
    controls.push(`<label style="--axis-colour:${spec.tone}">
      <input type="radio" name="profile-dimension" value="${i}" aria-label="${esc(label+' · '+choice)}" aria-controls="profile-dimension-${i}" ${i===first?'checked':''}>
      <span class="tp-selection">${swatch?`<img src="${esc(swatch)}" width="44" height="48" alt="" loading="lazy">`:''}</span>
      <strong class="${axis.letter?'is-chosen':''}">${esc(label)}</strong></label>`);
    const balance=axis.sets?`${poles[spec.poles[0]].short} ${left} · Close ${middle} · ${poles[spec.poles[1]].short} ${right}. A gap under ten points counts as close.`:'';
    const [winner,other]=test&&test.values[0]<test.values[1]?[1,0]:[0,1];
    const openSea=i===1&&test?.workIds[winner]==='opening-cma-106088'&&qualities.some(q=>q.qualityKey==='layered-space');
    const line=openSea?'You usually prefer layered scenes. Here you chose the open sea.':
      test?`You chose ${name(test.workIds[winner])} over ${name(test.workIds[other])}, a change from your earlier choices.`:
      axis.letter?takeaways[axis.letter]:esc(axis.text);
    const count=axis.letter?`You favoured ${choice.toLowerCase()} in ${axis.support.length} of ${both.length} comparisons.`:axis.text;
    const notes=[count,balance,pair?.observation,exception?`You also chose ${get(exception.workIds[1]).title} over ${get(exception.workIds[0]).title}.`:'',spec.question].filter(Boolean);
    const pictures=pair?`<div class="tp-type-pair">${pair.workIds.map(id=>`<figure>${art(id)}<figcaption>${name(id)}</figcaption></figure>`).join('')}</div>`:'';
    const detail={...axis,text:notes.join(' '),module:'visual-axis',counter:test?[...axis.counter,{...test,label:'A different choice',detail:axis.text}]:axis.counter};
    return `<article id="profile-dimension-${i}" style="--axis-colour:${spec.tone}" aria-label="${esc(label)}">
      <div class="tp-axis-copy"><p>${line}</p>
        ${both.length||test?`<details class="tp-evidence" data-evidence-title="${esc(label+' · '+choice)}">
          <summary aria-haspopup="dialog">See your scores <span aria-hidden="true">↗</span></summary>
          <div class="tp-evidence-body">${evidence(detail,{bodyOnly:true})}</div></details>`:''}
      </div>${pictures}</article>`;
  }).join('');
  const note=s.footnote;
  const {names,detail}=profileLinks(s,esc);
  const body=`<section id="profile-signature" class="tp-signature" aria-labelledby="signature-title">
    <header>
      <h2 id="signature-title">${complete?`<a class="tp-profile-name" style="--type-ink:${typeForCode(s.code).colour}" href="${gallery}#${s.code}">${esc(title)} ${code}</a>`:esc(title)}</h2>
      <a class="tp-profile-gallery" href="${gallery}">All ${tasteTypes.length} profiles <span aria-hidden="true">↗</span></a>
    </header>
    <aside class="tp-profile-links" aria-label="Taste profile matches">
      ${names}
      <details class="tp-evidence tp-matches" data-evidence-title="${complete?esc(title):'Your taste profiles'}">
        <summary aria-haspopup="dialog">${s.resolved===3?'Why both?':complete?'About your profile':'How profiles work'} <span aria-hidden="true">↗</span></summary>
        <div class="tp-evidence-body"><div class="tp-match-content">
          ${detail}
          ${s.summary&&s.resolved!==3?`<p>${esc(s.summary)}</p>`:''}
          ${s.prompt&&complete?`<p>${esc(s.prompt)}</p>`:''}
          ${note?`<article class="tp-type-note"><h3>${esc(note.title)}</h3><p>${esc(note.text)} ${esc(note.prompt)}</p>${evidence({...note,module:'visual-axis'})}</article>`:''}
          <footer><a href="${gallery}${complete?'#'+s.code:''}">Explore taste profiles ↗</a></footer>
        </div></div>
      </details>
    </aside>
    <div class="tp-signature-axes" role="radiogroup" aria-label="See the paintings behind a preference">${controls.join('')}</div>
    <div class="tp-type-readings">${axes}</div>
  </section>`;
  return {link,body};
}
