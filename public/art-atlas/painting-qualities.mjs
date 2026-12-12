import reviews from './artwork-attribute-reviews.json' with {type:'json'};
import {resolveArtworkAttributes} from './artwork-quality-review.mjs';
import {ARTWORK_ATTRIBUTE_DEFINITIONS as descriptions} from './artwork-attribute-definitions.mjs';
import {reproductionMeasures} from './reproduction-measures.mjs';

// Only the outer quarters get a searchable label. An unmeasured axis
// contributes no terms and never defaults to the low end.
const contrasts=[
  ['chroma','Muted colour','Vivid colour'],
  ['hueDiversity','Few hues','Many hues'],
  ['lightness','Dark tones','Light tones'],
  ['tonalSpread','Low contrast','High contrast'],
  ['edgeDensity','Sparse edges','Dense edges'],
  ['edgeFocus','Dispersed detail','Concentrated detail'],
  ['diagonals','Level or upright','Diagonal edges'],
  ['horizontal','Vertical emphasis','Horizontal emphasis']
];

export function paintingQualities(work){
  const values=reproductionMeasures(work);
  if(!values)return null;
  const review=resolveArtworkAttributes(work,{annotationReviews:reviews});
  const details=Object.entries(review?.attributes||{}).filter(([,v])=>v.status==='present')
    .map(([key,v])=>({label:descriptions[key].label,reason:v.reason}));
  const axes=contrasts.filter(([k])=>Number.isFinite(values[k]))
    .map(([k,low,high])=>({low,high,value:values[k],label:values[k]<=.25?low:values[k]>=.75?high:null}));
  return {details,axes,terms:[...details,...axes].map(x=>x.label).filter(Boolean)};
}
export function qualityMarkup(work,esc){
  const data=paintingQualities(work);
  if(!data)return '';
  const {details,axes}=data;
  const link=label=>`<a href="./paintings.html?q=${encodeURIComponent(label)}#qualities">${esc(label)} ↗</a>`;
  return `<details class="art-qualities"><summary>Look closer</summary>
    ${details.length?`<dl>${details.map(({label,reason})=>`<div><dt>${link(label)}</dt><dd>${esc(reason)}</dd></div>`).join('')}</dl>`:''}
    <p>Where this reproduction sits among 503 images. Follow a label to find paintings with the same quality.</p>
    ${axes.map(({low,high,label,value})=>`<div class="art-range">
      <span>${label===low?link(low):low}</span>
      <meter min="0" max="1" value="${value}" aria-label="${low} to ${high}"></meter>
      <span>${label===high?link(high):high}</span></div>`).join('')}
    <p>Colour, light and edges can change with the crop and the photograph. Linked measurements fall in the top or bottom quarter.</p>
    </details>`;
}
