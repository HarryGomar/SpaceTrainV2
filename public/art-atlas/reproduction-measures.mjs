import data from './reproduction-measures.json' with {type:'json'};
import {artworkPreviewHashes} from './ordinal-preference-graph.mjs';
import {isStudyEligibleArtwork} from './study-eligibility.mjs';

export const REPRODUCTION_MEASURE_VERSION = 'atlas-preview-v1';
export const REPRODUCTION_FIELDS = Object.freeze([...data.fields]);

// Percentile positions describe these preview files among eligible works.
// They are neither ratings nor estimates of a visitor's personality.
export function reproductionMeasures(work) {
  if (!work || !isStudyEligibleArtwork(work) || data.version !== REPRODUCTION_MEASURE_VERSION ||
      !Object.hasOwn(data.works, work.id)) return null;
  const [image, source, digest, ...values] = data.works[work.id];
  if (work.image !== image || work.sourceUrl !== source || values.length !== data.fields.length) return null;
  const hashes = [
    ...artworkPreviewHashes(work),
    work.analysis?.curatorialFacets?.reviewedImageSha256,
    work.featureLiteralReview?.sourceIdentity?.previewSha256
  ].filter(hash => hash !== undefined);
  if (!hashes.length || !hashes.every(h => typeof h === 'string' && h.toLowerCase() === digest)) return null;
  return Object.fromEntries(data.fields.map((key, index) => [key,values[index]]));
}
