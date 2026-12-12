# Reading the reproductions

These eight measurements describe the local preview a viewer is offered. The unit is a percentile within the 503 eligible preview files in this release. A score of 0.90 says that an image sits near the upper tenth of this particular set. A high score carries no value judgment.

All 506 local files have matching SHA-256 records. The three research-only files are excluded both from the reference distribution and from the public reader. The reader requires a matching artwork ID, preview path, source URL and preview digest, including the nested review hashes for the original sixteen paintings. Missing or conflicting identities yield null. A field can be null even in an otherwise verified record.

## What the scores distinguish

| Field | What increases the score | Known eligible files | Median change | 90th percentile change |
| --- | --- | ---: | ---: | ---: |
| lightness | Lighter median pixel | 503 | 0.4 | 1.6 |
| tonalSpread | Wider gap between the 10th and 90th percentiles of brightness | 503 | 0.8 | 3.3 |
| chroma | More separation between the strongest and weakest RGB channels in each pixel, averaged over the picture | 503 | 0.6 | 2.1 |
| hueDiversity | A more even distribution over a wider range of hues among coloured pixels | 476 | 0.5 | 1.8 |
| edgeDensity | More pixels with distinct light–dark edges | 503 | 1.6 | 5.8 |
| edgeFocus | A larger share of the edge strength in a small area | 502 | 2.6 | 7.9 |
| diagonals | Edges running at oblique angles | 502 | 2.2 | 7.5 |
| horizontal | More horizontal edge strength relative to vertical edge strength | 502 | 2.4 | 10.2 |

Changes are absolute **percentile points** after measuring again at higher resolution with a larger margin excluded. Pairs with a missing score in either pass are excluded from that change calculation. Lighting, cropping, printing, scanning, JPEG artefacts, different physical sizes and the source photography can all affect a result. A gap of only a few points is a poor basis for an explanation. These checks evaluate the measurement procedure. They cannot establish that any of the features explain a person's choices.

### Four comparisons worth making

* **Colour intensity or colour variety?** Rothko's *Orange and Yellow* is at the 99.9th percentile for RGB separation and around the 54th for hue diversity. Klee's *Abstraction with Reference to a Flowering Tree* reaches nearly the 100th percentile for hue diversity while sitting near the 20th for RGB separation. A reader can favour many different muted hues or just a few forceful ones.
* **Edges everywhere or in one place?** Pollock's *Convergence* scores near the top for edge density and the bottom for concentration. In Warhol's *Gold Marilyn Monroe* the strongest changes occupy much less of the image. This measures the image structure. The viewer may have looked elsewhere.
* **What does movement mean here?** Compare the oblique edges of Kandinsky's *Improvisation 26 (Rowing)* with the level and upright edges of Mondrian's *Composition with Red, Yellow, and Blue*. A depicted action, a painted stroke and an edge angle are three separate observations.
* **A dark painting can still have emphatic light.** Caravaggio's *The Taking of Christ* is near the bottom in median lightness. A small, bright region can remain visually important despite contributing little to the global brightness distribution. Keep the separate annotation for dramatic lighting.

## Method and audit

The offline tool trims 2.5% per side. It resamples to approximately 144 × 144 pixels in area while preserving the proportions to the nearest six-pixel grid. The sensitivity run uses 4% margins and roughly 192 × 192 pixels in area. RGB values are scaled to 0–1. Brightness uses the weighted sum 0.2126 R + 0.7152 G + 0.0722 B on the encoded preview. Hue diversity is the normalised entropy of twelve circular opponent-colour bins with interpolated weights. The score is withheld when too little colour signal is available.

A Sobel gradient estimates local brightness changes. Density counts pixels with magnitude of at least 0.10. For concentration and direction the weight is magnitude above 0.035, clipped at zero. Concentration is the share of weight in the seven strongest of 36 equal tiles. Direction is measured continuously from local gradients. Sparse edges covering under 1% of the image leave concentration and direction unknown. Ties receive the same midrank and missing values never enter a denominator.

Edge density and concentration have a rank correlation of −0.76. They should not count as two independent confirmations. Every other pair in this file has absolute correlation below 0.48. An additional inventory check found a 0.57 correlation between edge density and the older editorial complexity score, and 0.39 between chroma and the older colour score. In one fresh 50-round plan, 11–17 of the 18 planned ordinary preference panels offered a spread of at least 40 percentile points on each field. Those are potential contrasts only. Adaptive substitutions and missing responses can change coverage.

Run the following from the SpaceTrainV2 checkout. The generation environment used Python 3.12 with Pillow 13.0.0 and NumPy 2.3.5. Application users need none of these dependencies.

```text
python tools/measure-art-atlas.py --check --audit
node --test tests/art-atlas/reproduction-measures.test.mjs
```

Running the Python command without --check regenerates the small JSON file. A changed catalogue can shift ranks even for unchanged images. Version the reference distribution before comparing results across catalogue revisions.
