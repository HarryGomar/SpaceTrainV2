"""Measure local Art Atlas previews. No network, model weights or image outputs.

From the repository root run python tools/measure-art-atlas.py [--check] [--audit]
with Python 3.12, Pillow 13.0.0 and NumPy 2.3.5.
"""

import argparse
import hashlib
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

BASE = Path(__file__).resolve().parents[1] / 'public' / 'art-atlas'
OUTPUT = BASE / 'reproduction-measures.json'
FIELDS = ('lightness', 'tonalSpread', 'chroma', 'hueDiversity',
          'edgeDensity', 'edgeFocus', 'diagonals', 'horizontal')
VERSION = 'atlas-preview-v1'


def hue_diversity(rgb, chroma):
    # Suppress unreliable hue readings on nearly achromatic scans.
    if np.mean(chroma) < .05 or np.mean(chroma >= .1) < .10:
        return None
    r, g, b = np.moveaxis(rgb, -1, 0)
    # Opponent-plane hue angle with linear vote splitting at bin boundaries.
    hue = np.arctan2(math.sqrt(3) * (g - b), 2*r - g - b) * 6 / np.pi
    index = np.floor(hue).astype(int)
    offset = hue - index
    weight = np.maximum(chroma - .05, 0)
    counts = sum(np.bincount(((index + step) % 12).ravel(),
                             weights=(weight * part).ravel(), minlength=12)
                 for step, part in [(0, 1-offset), (1, offset)])
    p = counts[counts > 0] / counts.sum()
    return -np.sum(p * np.log(p)) / math.log(12)


def measure(path, size=144, inset=.025):
    with Image.open(path) as src:
        image = ImageOps.exif_transpose(src).convert('RGB')
        w, h = image.size
        # Maintain aspect ratio and approximately equal area across different
        # formats. Multiples of six permit equal-area tiles after the Sobel pass.
        def bins(side):
            return max(4, round(size * side / math.sqrt(w*h) / 6)) * 6

        width, height = bins(w), bins(h)
        sample = image.resize((width+2, height+2), Image.Resampling.LANCZOS,
                              box=(inset*w, inset*h, (1-inset)*w, (1-inset)*h))
        rgb = np.asarray(sample, dtype=np.float64) / 255

    luma = rgb[..., 0]*.2126 + rgb[..., 1]*.7152 + rgb[..., 2]*.0722
    dark, mid, light = np.quantile(luma, [.10, .50, .90])
    chroma = np.ptp(rgb, axis=-1)
    # Sobel magnitudes in units of a full dark-to-light step.
    dx = luma[:, 2:] - luma[:, :-2]
    dy = luma[2:, :] - luma[:-2, :]
    gx = (dx[:-2] + dx[2:] + 2*dx[1:-1])/4
    gy = (dy[:, :-2] + dy[:, 2:] + 2*dy[:, 1:-1])/4
    magnitude = np.hypot(gx, gy)
    # Threshold low-contrast gradients to limit the effect of JPEG noise.
    weight = np.maximum(magnitude - .035, 0)
    density = np.mean(magnitude >= .10)
    diagonal = horizontal = focus = None
    if np.mean(weight > 0) >= .01:
        tiles = weight.reshape(6, height//6, 6, width//6).sum(axis=(1, 3))
        focus = np.sort(tiles.ravel())[-7:].sum()/weight.sum()
        # An edge is perpendicular to its gradient. The signed double angle
        # is +1 on horizontal edges and -1 on vertical edges.
        horizontal_bias = (gy**2 - gx**2) / np.maximum(magnitude**2, 1e-12)
        diagonal = np.average(1-horizontal_bias**2, weights=weight)
        horizontal = np.average(horizontal_bias, weights=weight)
    values = [mid, light-dark, chroma.mean(), hue_diversity(rgb, chroma),
              density, focus, diagonal, horizontal]
    return [round(float(value), 6) if value is not None else None for value in values]


def eligible(work):
    return (work.get('eligibleForStudy') is not False and work.get('studyEligible') is not False
            and work.get('decorativeOnly') is not True)


def verified_preview(work, path):
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    source = work.get('provenance') or {}
    facets = (work.get('analysis') or {}).get('curatorialFacets') or {}
    literal = (work.get('featureLiteralReview') or {}).get('sourceIdentity') or {}
    hashes = [work.get('sha256'), work.get('previewSha256'), source.get('thumbnailSha256'),
              source.get('sha256'), (source.get('download') or {}).get('sha256'),
              facets.get('reviewedImageSha256'), literal.get('previewSha256')]
    if not any(hashes) or any(h.lower() != digest for h in hashes if h is not None):
        raise ValueError('Missing or stale preview identity for ' + work['id'])
    return digest


def ranks(measures, works):
    # Mid-ranks avoid ordering tied observations by artwork ID.
    values = {}
    for j, key in enumerate(FIELDS):
        data = [row[j] for row in measures]
        reference = sorted(v for w, v in zip(works, data) if v is not None and eligible(w))
        values[key] = [None if v is None else round(
            (sum(u < v for u in reference) + .5 * reference.count(v))/len(reference), 4)
            for v in data]
    return values


def report(rows, works):
    base = ranks(rows, works)
    check = ranks([measure(BASE/w['image'], 192, .04) for w in works], works)
    for key in FIELDS:
        p = np.array(base[key], float)
        other = np.array(check[key], float)
        delta = np.abs(p-other)
        order = sorted((i for i, w in enumerate(works) if eligible(w) and np.isfinite(p[i])),
                       key=lambda i: p[i])
        print(key, 'known', len(order), 'median and 90th percentile rank changes',
              np.round(np.nanquantile(delta, [.5, .9]), 3))
        print('low / high', [works[i]['id'] for i in order[:3]],
              [works[i]['id'] for i in order[-3:]])
    print('Rank correlations:')
    print(np.round(np.ma.corrcoef(np.ma.masked_invalid(np.array(list(base.values()), float))), 2))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--audit', action='store_true')
    args = parser.parse_args()
    works = json.loads((BASE/'artworks.json').read_text(encoding='utf-8'))
    rows, metadata = [], {}
    for work in works:
        path = BASE/work['image']
        digest = verified_preview(work, path)
        if work['id'] in metadata or not work.get('sourceUrl'):
            raise ValueError(work['id'])
        metadata[work['id']] = [work['image'], work['sourceUrl'], digest]
        rows.append(measure(path))
    percentiles = ranks(rows, works)
    for i, row in enumerate(metadata.values()):
        row.extend(percentiles[key][i] for key in FIELDS)
    output = {'version': VERSION, 'fields': FIELDS, 'works': metadata}
    serialized = json.dumps(output, ensure_ascii=False, separators=(',', ':'), allow_nan=False)+'\n'
    if args.check:
        if OUTPUT.read_text(encoding='utf-8') != serialized:
            raise SystemExit('Reproduction data differ. Review the asset and method before updating.')
    else:
        OUTPUT.write_text(serialized, encoding='utf-8', newline='\n')
    print(len(rows), 'records,', sum(map(eligible, works)), 'study-eligible')
    if args.audit:
        report(rows, works)


if __name__ == '__main__':
    main()
